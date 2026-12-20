import { numericTokenTypes } from "../arena.ts";
import type { Token } from "../../@types/index.d.ts";
import { equalsIgnoreCase } from "../../parser/utils/text.ts";
import { mathFuncs } from "../../syntax/constants.ts";
import { EnumAstNodeStatus, EnumToken } from "../types.ts";
import { type AstArena, TokenField } from "../arena.ts";
import { compute, type Fraction, rem, simplify } from "./math.ts";
import { renderValue } from "../../printer/render.ts";
import { canAdd } from "../../validation/calc-type.ts";

/**
 * the functions whose result is a number. the angles of `asin()` and `acos()` are created before the lookup
 */
const numbers = new Set(["sin", "cos", "asin", "acos", "sign", "tan"]);

/**
 * the operators of a calculation
 */
type ArithmeticOperator = EnumToken.Add | EnumToken.Plus | EnumToken.Sub | EnumToken.Div | EnumToken.Mul;

/**
 * numeric value of a token: a number or a fraction
 * @param arena
 * @param token
 */
function numericValue(arena: AstArena, token: Token): number | Fraction | null {
    const fraction: Token = arena.getFraction(token);

    if (fraction !== 0) {
        return [arena.numericValue[arena.firstChild[fraction]], arena.numericValue[arena.lastChild[fraction]]];
    }

    return getValue(arena, token);
}

/**
 * set the numeric value of a token: a number or a fraction
 * @param arena
 * @param token
 * @param val
 */
function setNumericValue(arena: AstArena, token: Token, val: number | Fraction | [number, number]): void {
    if (typeof val === "number") {
        arena.setFraction(token, null);
        arena.numericValue[token] = val;
        return;
    }

    arena.setFraction(
        token,
        arena.createFraction(
            arena.createToken(EnumToken.NumberTokenType, val[0]),
            arena.createToken(EnumToken.NumberTokenType, val[1]),
        ),
    );
}

/**
 * allocate a token with the location of another token
 * @param arena
 * @param typ
 * @param location
 * @param val
 * @param unit
 */
function tokenAt(arena: AstArena, typ: EnumToken, location: Token, val?: number | string, unit?: string): Token {
    const token: Token = arena.createToken(typ, val, unit);

    arena.copyLocation(token, location);
    return token;
}

/**
 * evaluate an array of tokens. the tokens are cloned: the result does not share any token with the input
 * @param arena
 * @param tokens
 */
export function evaluate(arena: AstArena, tokens: Token[]): Token[] {
    return evaluateTokens(
        arena,
        tokens.map((token: Token) => arena.clone(token, true)),
    );
}

/**
 * evaluate an array of tokens. the tokens are moved into the result
 * @param arena
 * @param tokens
 */
function evaluateTokens(arena: AstArena, tokens: Token[]): Token[] {
    let nodes: Token[];

    // a malformed expression that a substituted function may complete is not evaluated: `calc(1px var(--op) 2px)`,
    // see parseDeclaration()
    if (tokens.length === 1 && arena.flags[tokens[0]] & EnumAstNodeStatus.Malformed) {
        return tokens;
    }

    if (
        tokens.length === 1 &&
        (arena.dataTypes[tokens[0]] === EnumToken.MathFunctionTokenType ||
            arena.dataTypes[tokens[0]] === EnumToken.FunctionTokenType) &&
        mathFuncs.includes(arena.resolveString(arena.stringValue[tokens[0]]))
    ) {
        // the arguments, with their whitespace
        const chi: Token[][] = [];

        for (let t = arena.firstToken[tokens[0]]; t !== 0; t = arena.nextSibling[t]) {
            const typ: EnumToken = arena.dataTypes[t];

            if (chi.length === 0 || typ === EnumToken.CommaTokenType) {
                chi.push([]);
            }

            if (typ === EnumToken.CommaTokenType) {
                continue;
            }

            chi[chi.length - 1].push(t);
        }

        const children: Token[] = [];

        for (let i = 0; i < chi.length; i++) {
            if (children.length > 0) {
                children.push(arena.createToken(EnumToken.CommaTokenType));
            }

            const values: Token[] = chi[i].filter(
                (t: Token): boolean =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
            );

            // an argument of several values is not a calculation: its values are kept, the math functions are
            // computed. `repeat(2, 1fr 2fr)`, `repeat(2, [a] 1fr [b])`, `anchor(--a right)`, `repeat(2, calc(1px + 2px)
            // 1fr)` is `repeat(2, 3px 1fr)`
            if (!isCalculation(arena, values)) {
                let start: number = 0;
                let end: number = chi[i].length;

                while (start < end && arena.dataTypes[chi[i][start]] === EnumToken.WhitespaceTokenType) {
                    start++;
                }

                while (end > start && arena.dataTypes[chi[i][end - 1]] === EnumToken.WhitespaceTokenType) {
                    end--;
                }

                for (let j = start; j < end; j++) {
                    const token: Token = chi[i][j];
                    const type: EnumToken = arena.dataTypes[token];

                    if (
                        type === EnumToken.MathFunctionTokenType ||
                        (type === EnumToken.FunctionTokenType &&
                            mathFuncs.includes(arena.resolveString(arena.stringValue[token])))
                    ) {
                        const result: Token[] = evaluateTokens(arena, [token]);

                        // a value that is not computed keeps its function: `calc(1px + var(--a))`
                        children.push(
                            result.length === 1 && arena.dataTypes[result[0]] !== EnumToken.BinaryExpressionTokenType
                                ? result[0]
                                : token,
                        );
                        continue;
                    }

                    children.push(token);
                }

                continue;
            }

            for (const token of evaluateTokens(arena, values)) {
                children.push(token);
            }
        }

        arena.setTokenList(tokens[0], children);

        const result = evaluateFunc(arena, tokens[0]);

        if (result == null) {
            return tokens;
        }

        if (
            arena.dataTypes[result[0]] === EnumToken.MathFunctionTokenType &&
            arena.resolveString(arena.stringValue[result[0]]) === "calc" &&
            arena.tokenCount(result[0]) === 1
        ) {
            return arena.tokens(result[0]);
        }

        return result;
    }

    const expression: Token | null = buildExpression(arena, tokens);

    // a malformed expression is not evaluated: `calc(1px +)` in the value of a custom property
    if (expression == null) {
        return tokens;
    }

    nodes = inlineExpression(arena, evaluateExpression(arena, expression));

    if (nodes.length <= 1) {
        if (nodes.length === 1) {
            if (arena.dataTypes[nodes[0]] === EnumToken.BinaryExpressionTokenType) {
                return inlineExpression(arena, nodes[0]);
            }

            if (
                arena.dataTypes[nodes[0]] === EnumToken.IdenTokenType &&
                // @ts-expect-error
                typeof Math[arena.resolveString(arena.stringValue[nodes[0]]).toUpperCase()] === "number"
            ) {
                // @ts-ignore
                const val: number = Math[arena.resolveString(arena.stringValue[nodes[0]]).toUpperCase()] as number;

                arena.resetToken(nodes[0], EnumToken.NumberTokenType, val);
                return nodes;
            }
        }

        return nodes;
    }

    const map: Map<EnumToken, Token[]> = new Map();
    let token: Token;
    let typ: EnumToken;
    let i: number;

    for (i = 0; i < nodes.length; i++) {
        token = nodes[i];
        typ = arena.dataTypes[token];

        if (typ === EnumToken.Add || typ === EnumToken.Plus) {
            continue;
        }

        if (typ === EnumToken.Sub) {
            if (!isScalarToken(arena, nodes[i + 1])) {
                token = arena.createList(EnumToken.ListToken, [nodes[i], nodes[i + 1]]);
                arena.spanLocation(token, nodes[i], nodes[i + 1]);
            } else {
                token = doEvaluate(
                    arena,
                    nodes[i + 1],
                    tokenAt(arena, EnumToken.NumberTokenType, nodes[i + 1], -1),
                    EnumToken.Mul,
                );

                if (arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType) {
                    token = arena.createList(EnumToken.ListToken, [nodes[i], nodes[i + 1]]);
                    arena.spanLocation(token, nodes[i], nodes[i + 1]);
                }
            }

            i++;
            typ = arena.dataTypes[token];
        }

        if (!map.has(typ)) {
            map.set(typ, [token]);
        } else {
            (map.get(typ) as Token[]).push(token);
        }
    }

    // the terms of the result: a token, and whether it is subtracted
    const terms: Array<[boolean, Token]> = [];
    // the terms of the sum, see doEvaluate()
    const sumTerms: Token[] = [];

    for (const values of map.values()) {
        for (const value of values) {
            sumTerms.push(value);
        }
    }

    for (const [key, values] of map) {
        // the subtracted terms that are not computed (`- var(--a)`) carry their sign: they are not added together
        if (key === EnumToken.ListToken) {
            for (const value of values) {
                terms.push([true, arena.tokens(value)[1]]);
            }

            continue;
        }

        const computed: Token[] = [];

        if (numericTokenTypes.has(key)) {
            computed.push(...mergeCompatibleValues(arena, values, sumTerms));
        } else {
            computed.push(
                values.reduce((acc: Token, curr: Token) => doEvaluate(arena, acc, curr, EnumToken.Add, sumTerms)),
            );
        }

        for (const token of computed) {
            // a subtracted zero is -0: `1px - 0` is not `1px + -0`
            if (
                arena.dataTypes[token] !== EnumToken.BinaryExpressionTokenType &&
                numericTokenTypes.has(arena.dataTypes[token]) &&
                (arena.numericValue[token] < 0 || Object.is(arena.numericValue[token], -0))
            ) {
                arena.numericValue[token] = -arena.numericValue[token];
                terms.push([true, token]);
                continue;
            }

            terms.push([false, token]);
        }
    }

    // a computed term that is 0 is dropped when a compatible term remains: `1px - (var(--a) + 1px)` is `-1*var(--a)`.
    // zero numbers and zero percentages are always additive identities.
    const kept: Array<[boolean, Token]> = [];

    for (let i = 0; i < terms.length; i++) {
        const term: [boolean, Token] = terms[i];
        const token: Token = term[1];

        if (terms.length === 1 || !isZero(arena, token) || !canDropZeroTerm(arena, token, terms)) {
            kept.push(term);
        }
    }

    // every term is 0: a term that is not a percentage is kept, `0%` does not change a sum. `calc(0% + 0px)` is `0px`
    if (kept.length === 0) {
        let term: [boolean, Token] = terms[0];

        for (let i = 0; i < terms.length; i++) {
            if (arena.dataTypes[terms[i][1]] !== EnumToken.PercentageTokenType) {
                term = terms[i];
                break;
            }
        }

        kept.push(term);
    }
    const result: Token[] = [];

    for (let i = 0; i < kept.length; i++) {
        const [negative, token] = kept[i];

        if (i > 0) {
            result.push(tokenAt(arena, negative ? EnumToken.Sub : EnumToken.Add, token));
            result.push(token);
            continue;
        }

        if (!negative) {
            result.push(token);
        } else if (numericTokenTypes.has(arena.dataTypes[token])) {
            // the first term keeps its sign: `-1px - var(--a)`
            arena.numericValue[token] = -arena.numericValue[token];
            result.push(token);
        } else {
            // a subtracted term that is not computed is multiplied by -1: `calc(-1*var(--a))`
            const product: Token = arena.createBinaryExpression(
                EnumToken.Mul,
                tokenAt(arena, EnumToken.NumberTokenType, token, -1),
                token,
            );

            arena.copyLocation(product, token);
            result.push(product);
        }
    }

    return result;
}

/**
 * group the values whose units can be converted into each other, each group is replaced by its sum
 */
function mergeCompatibleValues(arena: AstArena, values: Token[], sumTerms: Token[]): Token[] {
    const groups: Token[][] = [];

    for (const value of values) {
        const group: Token[] | undefined = groups.find((group: Token[]): boolean =>
            group.every((other: Token): boolean => canConvertUnits(arena, value, other)),
        );

        if (group === undefined) {
            groups.push([value]);
        } else {
            group.push(value);
        }
    }

    return groups.map((group: Token[]): Token => shortestSum(arena, group, sumTerms));
}

/**
 * true if the unit of each value can be converted to the unit of the other
 *
 * @param arena
 * @param a
 * @param b
 * @returns
 */
function canConvertUnits(arena: AstArena, a: Token, b: Token): boolean {
    if (arena.dataTypes[a] !== arena.dataTypes[b]) {
        return false;
    }

    if (arena.unit[a] === arena.unit[b]) {
        return true;
    }

    return (
        arena.unit[a] !== 0 &&
        arena.unit[b] !== 0 &&
        convertUnit(arena, a, b) !== null &&
        convertUnit(arena, b, a) !== null
    );
}

/**
 * the sum of the values, in the unit that gives the shortest result
 */
function shortestSum(arena: AstArena, values: Token[], sumTerms: Token[]): Token {
    if (values.length < 2) {
        return values[0];
    }

    let best: Token | null = null;
    let bestLength = Infinity;
    const units = new Set<number>();

    for (const target of values) {
        const unit = arena.unit[target];

        if (units.has(unit)) {
            continue;
        }

        units.add(unit);

        let result: Token | null = null;
        let valid = true;

        for (const value of values) {
            const converted: Token | null =
                arena.unit[value] === unit ? arena.clone(value, true) : convertUnit(arena, value, target);

            if (converted === null) {
                valid = false;
                break;
            }

            result = result === null ? converted : doEvaluate(arena, result, converted, EnumToken.Add, sumTerms);

            if (arena.dataTypes[result] === EnumToken.BinaryExpressionTokenType) {
                valid = false;
                break;
            }
        }

        if (valid && result !== null) {
            const length = renderValue(arena, result, minifyOptions, Object.create(null)).length;

            if (length < bestLength) {
                best = result;
                bestLength = length;
            }
        }
    }

    return best ?? values.reduce((acc: Token, curr: Token) => doEvaluate(arena, acc, curr, EnumToken.Add, sumTerms));
}

/**
 * evaluate arithmetic operation
 * @param arena
 * @param l
 * @param r
 * @param op
 * @param terms the terms of the sum that contains the operation: a zero is dropped when it can be added to every term
 */
function doEvaluate(arena: AstArena, l: Token, r: Token, op: ArithmeticOperator, terms: Token[] | null = null): Token {
    const defaultReturn = (): Token => {
        const token: Token = arena.createBinaryExpression(op, l, r);

        arena.spanLocation(token, l, r);
        return token;
    };

    let lType: EnumToken = arena.dataTypes[l];
    let rType: EnumToken = arena.dataTypes[r];

    if (!isScalarToken(arena, l) || !isScalarToken(arena, r)) {
        return defaultReturn();
    }

    // a zero does not change a sum when it can be added to the other terms: `0% + 1px` is `1px`, `1px - 0%` is `1px`,
    // `0px + 1em` is `1em`, `1rem - 0%` is `1rem`. the terms that cannot be added are kept: `0px + 1s` and `0 + 1px`
    // are invalid, `0s + 3% + 1px` is invalid (the percentage is a length). the operands of the same type and unit
    // are computed
    if (
        (op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) &&
        (lType !== rType || arena.unit[l] !== arena.unit[r])
    ) {
        const lZero: boolean = isZero(arena, l);
        const rZero: boolean = isZero(arena, r);
        // the zero that is dropped: a zero percentage is dropped before a zero that is not a percentage,
        // `calc(0% + 0px)` is `0px`
        const dropRight: boolean =
            rZero && !(lZero && lType === EnumToken.PercentageTokenType && rType !== EnumToken.PercentageTokenType);

        if ((lZero || rZero) && canAdd(arena, l, r) && (terms === null || fitsSum(arena, dropRight ? r : l, terms))) {
            if (dropRight) {
                return l;
            }

            if (op !== EnumToken.Sub) {
                return r;
            }

            // `0% - 1px` is `0px - 1px`, `0px - 1em` is `0em - 1em`
            if (numericTokenTypes.has(rType)) {
                const zero: Token = arena.clone(r, true);

                setNumericValue(arena, zero, 0);
                return doEvaluate(arena, zero, r, op);
            }
        }
    }

    // the units of a quotient are converted, see ratio()
    if (
        op !== EnumToken.Div &&
        lType === rType &&
        arena.unit[l] !== 0 &&
        arena.unit[r] !== 0 &&
        arena.unit[l] !== arena.unit[r]
    ) {
        // the operands of a sum are converted to the unit of either operand, the shorter result is kept:
        // `1dppx + 1x` is 2x, `1in + 1px` is 97px, `1cm + 1mm` is 11mm
        if (op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) {
            const right: Token | null = convertUnit(arena, r, l);
            const left: Token | null = right === null ? null : convertUnit(arena, l, r);

            if (right !== null && left !== null) {
                const a: Token = doEvaluate(arena, l, right, op);
                const b: Token = doEvaluate(arena, left, r, op);

                return renderValue(arena, b, minifyOptions, Object.create(null)).length <
                    renderValue(arena, a, minifyOptions, Object.create(null)).length
                    ? b
                    : a;
            }
        }

        return defaultReturn();
    }

    if (lType === EnumToken.IdenTokenType) {
        const val: string = arena.resolveString(arena.stringValue[l]);

        if (equalsIgnoreCase(val, "Infinity")) {
            arena.dataTypes[l] = lType = EnumToken.InfinityTokenType;
        } else if (equalsIgnoreCase(val, "-Infinity")) {
            arena.dataTypes[l] = lType = EnumToken.NegativeInfinityTokenType;
        } else if (equalsIgnoreCase(val, "NaN")) {
            arena.dataTypes[l] = lType = EnumToken.NaNTokenType;
        }
    }

    if (rType === EnumToken.IdenTokenType) {
        const val: string = arena.resolveString(arena.stringValue[r]);

        if (equalsIgnoreCase(val, "Infinity")) {
            arena.dataTypes[r] = rType = EnumToken.InfinityTokenType;
        } else if (equalsIgnoreCase(val, "-Infinity")) {
            arena.dataTypes[r] = rType = EnumToken.NegativeInfinityTokenType;
        } else if (equalsIgnoreCase(val, "NaN")) {
            arena.dataTypes[r] = rType = EnumToken.NaNTokenType;
        }
    }

    // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/calc-keyword#notes
    if (lType === EnumToken.NaNTokenType || rType === EnumToken.NaNTokenType) {
        return computeNaN(arena, l, r, defaultReturn);
    }

    if (
        lType === EnumToken.InfinityTokenType ||
        lType === EnumToken.NegativeInfinityTokenType ||
        rType === EnumToken.InfinityTokenType ||
        rType === EnumToken.NegativeInfinityTokenType
    ) {
        return computeInfinity(arena, l, r, op, defaultReturn);
    }

    if (lType === EnumToken.FunctionTokenType || lType === EnumToken.MathFunctionTokenType) {
        const val = evaluateFunc(arena, l);

        if (
            val == null ||
            (val.length === 1 &&
                (arena.dataTypes[val[0]] === EnumToken.MathFunctionTokenType ||
                    arena.dataTypes[val[0]] === EnumToken.FunctionTokenType))
        ) {
            return defaultReturn();
        }

        if (val.length === 1) {
            l = val[0];
            lType = arena.dataTypes[l];
        }
    }

    if (rType === EnumToken.FunctionTokenType || rType === EnumToken.MathFunctionTokenType) {
        const val = evaluateFunc(arena, r);

        if (
            val == null ||
            (val.length === 1 &&
                (arena.dataTypes[val[0]] === EnumToken.MathFunctionTokenType ||
                    arena.dataTypes[val[0]] === EnumToken.FunctionTokenType))
        ) {
            return defaultReturn();
        }

        if (val.length === 1) {
            r = val[0];
            rType = arena.dataTypes[r];
        }
    }

    if (op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) {
        if (lType !== rType) {
            return defaultReturn();
        }
    }

    let typ: EnumToken =
        lType === EnumToken.NumberTokenType || lType === EnumToken.IdenTokenType
            ? rType
            : rType === EnumToken.NumberTokenType
              ? lType
              : lType === EnumToken.PercentageTokenType
                ? rType
                : lType;

    // a product of dimensions is unchanged: `1px * 2px` is a length². a percentage is multiplied (`2px * 50%` is 1px)
    if (
        op === EnumToken.Mul &&
        isDimensionType(lType) &&
        isDimensionType(rType) &&
        lType !== EnumToken.PercentageTokenType &&
        rType !== EnumToken.PercentageTokenType
    ) {
        return defaultReturn();
    }

    // a quotient of dimensions: a number when the units are compatible (`10px / 2px` is 5, `1s / 500ms` is 2),
    // unchanged otherwise (`1px / 1em`, `10 / 3px`)
    if (op === EnumToken.Div && (isDimensionType(lType) || isDimensionType(rType))) {
        if (isDimensionType(rType)) {
            return ratio(arena, l, r) ?? defaultReturn();
        }
    }

    let v1: number | Fraction | null = numericValue(arena, l);
    let v2: number | Fraction | null = numericValue(arena, r);

    if (op === EnumToken.Mul) {
        if (lType !== EnumToken.NumberTokenType && rType !== EnumToken.NumberTokenType) {
            if (typeof v1 === "number" && lType === EnumToken.PercentageTokenType) {
                v1 = [v1, 100];
            } else if (typeof v2 === "number" && rType === EnumToken.PercentageTokenType) {
                v2 = [v2, 100];
            }
        }
    }

    // division by zero: NaN or an infinity, with the unit of the dividend (`calc(1px / 0)` is `calc(1/0*1px)`)
    if (op === EnumToken.Div && v2 == 0) {
        const dividend: number = typeof v1 === "number" ? v1 : (v1 as Fraction)[0] / (v1 as Fraction)[1];
        // the sign of the zero is the sign of the infinity: 1 / -0 is -Infinity
        const result: number = dividend === 0 || Number.isNaN(dividend) ? NaN : dividend / (v2 as number);
        const token: Token = arena.createToken(lType === EnumToken.IdenTokenType ? EnumToken.NumberTokenType : lType);

        arena.unit[token] = arena.unit[l];
        setNumericValue(arena, token, result);
        arena.spanLocation(token, l, r);

        return token;
    }

    const val: number | Fraction | [number, number] = compute(
        v1 as number | Fraction,
        v2 as number | Fraction,
        op as EnumToken.Add | EnumToken.Sub | EnumToken.Mul | EnumToken.Div,
    );

    // the result inherits the unit of the dimension operand
    const base: Token = lType === EnumToken.NumberTokenType || lType === EnumToken.IdenTokenType ? r : l;
    const token: Token = arena.createToken(typ === EnumToken.IdenTokenType ? EnumToken.NumberTokenType : typ);

    arena.unit[token] = arena.unit[base];
    setNumericValue(arena, token, val);
    arena.spanLocation(token, l, r);

    return token;
}

/**
 * the result of an operation that has a `NaN` operand, the default result when it is not known
 *
 * @param arena
 * @param l
 * @param r
 * @param defaultReturn
 * @returns
 */
function computeNaN(arena: AstArena, l: Token, r: Token, defaultReturn: () => Token): Token {
    const lType: EnumToken = arena.dataTypes[l];
    const rType: EnumToken = arena.dataTypes[r];

    if (lType === EnumToken.NaNTokenType) {
        if (
            rType === EnumToken.NumberTokenType ||
            (rType === EnumToken.IdenTokenType &&
                // @ts-expect-error
                typeof Math[arena.resolveString(arena.stringValue[r]).toUpperCase()] === "string")
        ) {
            return l;
        }

        // NaN Infinity e pi ...
        if (
            rType === EnumToken.IdenTokenType ||
            rType === EnumToken.InfinityTokenType ||
            rType === EnumToken.NegativeInfinityTokenType
        ) {
            return l;
        }

        // inlined: arena.isNumeric(r)
        if (numericTokenTypes.has(arena.dataTypes[r])) {
            setNumericValue(arena, r, 1);
        }

        return rType === EnumToken.NaNTokenType ? l : defaultReturn();
    }

    if (rType === EnumToken.NaNTokenType) {
        if (
            lType === EnumToken.NumberTokenType ||
            (lType === EnumToken.IdenTokenType &&
                // @ts-expect-error
                typeof Math[arena.resolveString(arena.stringValue[l]).toUpperCase()] === "string")
        ) {
            return r;
        }

        // inlined: arena.isNumeric(l)
        if (numericTokenTypes.has(arena.dataTypes[l])) {
            setNumericValue(arena, l, 1);
        }
    }

    return defaultReturn();
}

/**
 * the result of an operation that has an infinite operand, the default result when it is not known
 *
 * @param arena
 * @param l
 * @param r
 * @param op
 * @param defaultReturn
 * @returns
 */
function computeInfinity(
    arena: AstArena,
    l: Token,
    r: Token,
    op: ArithmeticOperator,
    defaultReturn: () => Token,
): Token {
    const lType: EnumToken = arena.dataTypes[l];
    const rType: EnumToken = arena.dataTypes[r];

    if (lType === EnumToken.InfinityTokenType || lType === EnumToken.NegativeInfinityTokenType) {
        if (rType === EnumToken.InfinityTokenType || rType === EnumToken.NegativeInfinityTokenType) {
            // Infinity / Infinity Infinity - Infinity
            if (
                op === EnumToken.Div ||
                (op === EnumToken.Add && lType !== rType) ||
                (op === EnumToken.Sub && lType === rType)
            ) {
                arena.dataTypes[l] = EnumToken.NaNTokenType;
                return l;
            }

            // Infinity * -Infinity is -Infinity, -Infinity * -Infinity is Infinity. the sign of a sum is the sign of
            // its left operand: -Infinity - Infinity is -Infinity
            if (op === EnumToken.Mul) {
                arena.dataTypes[l] =
                    lType === rType ? EnumToken.InfinityTokenType : EnumToken.NegativeInfinityTokenType;
            }

            return l;
        }

        const value = getValue(arena, r) as number;
        const sign = Math.sign(value);

        const isNumber: boolean = rType === EnumToken.NumberTokenType || rType === EnumToken.IdenTokenType;

        // Infinity * 0
        if (value === 0 && op === EnumToken.Mul) {
            arena.dataTypes[l] = EnumToken.NaNTokenType;
            return isNumber ? l : defaultReturn();
        }

        if (isNumber) {
            arena.numericValue[r] /= arena.numericValue[r] * sign;
        }

        if (op === EnumToken.Div) {
            if (isNumber) {
                arena.resetToken(r, EnumToken.NumberTokenType, sign < 0 ? -0 : 0);
                return r;
            }

            return defaultReturn();
        }

        // Infinity * -1 is -Infinity, Infinity + -1 is Infinity
        if (sign === -1 && op === EnumToken.Mul) {
            arena.dataTypes[l] =
                lType === EnumToken.InfinityTokenType
                    ? EnumToken.NegativeInfinityTokenType
                    : EnumToken.InfinityTokenType;
        }

        return isNumber ? l : defaultReturn();
    }

    if (rType === EnumToken.InfinityTokenType || rType === EnumToken.NegativeInfinityTokenType) {
        const value: number = getValue(arena, l) as number;
        let sign = Math.sign(value);
        const isNumber: boolean = lType === EnumToken.NumberTokenType || lType === EnumToken.IdenTokenType;

        if (isNumber) {
            arena.resetToken(l, EnumToken.NumberTokenType, sign);
        }

        if (value === 0 && op === EnumToken.Mul) {
            arena.dataTypes[l] = EnumToken.NaNTokenType;
            return l;
        }

        if (op === EnumToken.Div) {
            if (isNumber) {
                arena.resetToken(l, EnumToken.NumberTokenType, sign < 0 ? -0 : 0);
                return l;
            }

            return defaultReturn();
        }

        // 1 - Infinity is -Infinity, -1 * Infinity is -Infinity
        if (isNumber && (op === EnumToken.Sub || (op === EnumToken.Mul && sign < 0))) {
            arena.dataTypes[r] =
                rType === EnumToken.InfinityTokenType
                    ? EnumToken.NegativeInfinityTokenType
                    : EnumToken.InfinityTokenType;
        }

        return isNumber || value === 0 ? r : defaultReturn();
    }

    return defaultReturn();
}

/**
 * numeric value of a scalar token
 * @param arena
 * @param t
 */
function getValue(arena: AstArena, t: Token): number | null {
    const typ: EnumToken = arena.dataTypes[t];

    if (typ === EnumToken.IdenTokenType) {
        // @ts-ignore
        return Math[arena.resolveString(arena.stringValue[t]).toUpperCase()] as number;
    }

    if (typ === EnumToken.FractionTokenType) {
        return arena.numericValue[arena.firstChild[t]] / arena.numericValue[arena.lastChild[t]];
    }

    // inlined: arena.isNumeric(t)
    if (!numericTokenTypes.has(arena.dataTypes[t])) {
        // not a number
        return NaN;
    }

    const fraction: Token = arena.getFraction(t);

    if (fraction !== 0) {
        return arena.numericValue[arena.firstChild[fraction]] / arena.numericValue[arena.lastChild[fraction]];
    }

    return arena.numericValue[t];
}

/**
 * convert an angle token to radians (in place)
 * @param arena
 * @param token
 */
function toRadians(arena: AstArena, token: Token): Token {
    if (arena.dataTypes[token] === EnumToken.NumberTokenType) {
        arena.dataTypes[token] = EnumToken.AngleTokenType;
        // inlined: arena.setUnitString(token, "rad")
        arena.unit[token] = "rad" == null ? 0 : arena.internString("rad");
    } else if (
        arena.dataTypes[token] === EnumToken.AngleTokenType &&
        arena.resolveString(arena.unit[token]) !== "rad"
    ) {
        switch (arena.resolveString(arena.unit[token])) {
            case "deg":
                arena.numericValue[token] *= Math.PI / 180;
                // inlined: arena.setUnitString(token, "rad")
                arena.unit[token] = "rad" == null ? 0 : arena.internString("rad");
                break;
            case "grad":
                arena.numericValue[token] *= Math.PI / 200;
                // inlined: arena.setUnitString(token, "rad")
                arena.unit[token] = "rad" == null ? 0 : arena.internString("rad");
                break;
            case "turn":
                arena.numericValue[token] *= 2 * Math.PI;
                // inlined: arena.setUnitString(token, "rad")
                arena.unit[token] = "rad" == null ? 0 : arena.internString("rad");
                break;
        }
    }

    return token;
}

/**
 * evaluate a math function
 * @param arena
 * @param token
 */
/**
 * the value of a dimension in the canonical unit of its type (px, deg, ms, Hz, dppx), null when the unit cannot be
 * converted (the relative lengths, the flexible lengths, the unknown units)
 * @param type
 * @param unit lowercase
 * @param value
 */
export function canonicalValue(type: EnumToken, unit: string, value: number): number | null {
    switch (type) {
        case EnumToken.LengthTokenType:
            switch (unit) {
                case "px":
                    return value;
                case "cm":
                    return (value * 96) / 2.54;
                case "mm":
                    return (value * 96) / 25.4;
                case "q":
                    return (value * 96) / 101.6;
                case "in":
                    return value * 96;
                case "pc":
                    return value * 16;
                case "pt":
                    return (value * 4) / 3;
            }

            return null;

        case EnumToken.AngleTokenType:
            switch (unit) {
                case "deg":
                    return value;
                case "rad":
                    return (value * 180) / Math.PI;
                case "grad":
                    return (value * 9) / 10;
                case "turn":
                    return value * 360;
            }

            return null;

        case EnumToken.TimeTokenType:
            return unit === "ms" ? value : unit === "s" ? value * 1000 : null;

        case EnumToken.FrequencyTokenType:
            return unit === "hz" ? value : unit === "khz" ? value * 1000 : null;

        case EnumToken.ResolutionTokenType:
            switch (unit) {
                case "dppx":
                case "x":
                    return value;
                case "dpi":
                    return value / 96;
                case "dpcm":
                    return (value * 2.54) / 96;
            }

            return null;
    }

    return null;
}

/**
 * a value converted from a unit to another unit of the same type: `192dpi` is `2dppx`, `1in` is `96px`. null when the
 * units cannot be converted (the relative lengths, the flexible lengths, the unknown units)
 * @param type
 * @param unit lowercase
 * @param value
 * @param target lowercase
 */
export function convertValue(type: EnumToken, unit: string, value: number, target: string): number | null {
    if (unit === target) {
        return value;
    }

    const a: number | null = canonicalValue(type, unit, value);
    const b: number | null = a === null ? null : canonicalValue(type, target, 1);

    return a === null || b === null ? null : a / b;
}

/**
 * the units a resolution is rendered with, the shortest result is kept: `192dpi` is `2x`, `100dpi` is kept
 */
export const resolutionRenderUnits: readonly string[] = ["x", "dpi", "dpcm"];

/**
 * the results of a sum are compared in their minified form
 */
const minifyOptions = { minify: true };

/**
 * a dimension converted to the unit of another dimension of the same type, null when the units cannot be converted
 * (`1em` to px)
 * @param arena
 * @param token
 * @param target the dimension that has the unit
 */
function convertUnit(arena: AstArena, token: Token, target: Token): Token | null {
    const typ: EnumToken = arena.dataTypes[token];
    const value: number | Fraction | null = numericValue(arena, token);

    if (value === null) {
        return null;
    }

    const converted: number | null = convertValue(
        typ,
        arena.resolveString(arena.lowerStringId(arena.unit[token])),
        typeof value === "number" ? value : value[0] / value[1],
        arena.resolveString(arena.lowerStringId(arena.unit[target])),
    );

    return converted === null ? null : tokenAt(arena, typ, token, converted, arena.resolveString(arena.unit[target]));
}

/**
 * the quotient of two dimensions: a number when the units are compatible (the same unit, or units of the same type
 * that are converted: `1in / 1px` is 96), null otherwise
 * @param arena
 * @param l
 * @param r
 */
function ratio(arena: AstArena, l: Token, r: Token): Token | null {
    const lType: EnumToken = arena.dataTypes[l];

    if (lType !== arena.dataTypes[r]) {
        return null;
    }

    const v1: number | Fraction | null = numericValue(arena, l);
    const v2: number | Fraction | null = numericValue(arena, r);

    if (v1 == null || v2 == null) {
        return null;
    }

    const lUnit: string = arena.resolveString(arena.lowerStringId(arena.unit[l]));
    const rUnit: string = arena.resolveString(arena.lowerStringId(arena.unit[r]));
    let val: number | Fraction;

    if (lUnit === rUnit) {
        // the same unit: the fraction is kept when it is shorter (`10px / 3px` is 10/3)
        const a: number = typeof v1 === "number" ? v1 : v1[0] / v1[1];
        const b: number = typeof v2 === "number" ? v2 : v2[0] / v2[1];

        val = b === 0 ? a / b : compute(v1, v2, EnumToken.Div);
    } else {
        const a: number | null = canonicalValue(lType, lUnit, typeof v1 === "number" ? v1 : v1[0] / v1[1]);
        const b: number | null = canonicalValue(lType, rUnit, typeof v2 === "number" ? v2 : v2[0] / v2[1]);

        if (a === null || b === null) {
            return null;
        }

        val = a / b;
    }

    const token: Token = arena.createToken(EnumToken.NumberTokenType);

    setNumericValue(arena, token, val);
    arena.spanLocation(token, l, r);

    return token;
}

/**
 * the trigonometric functions: their arguments are numbers or angles, not percentages
 */
const trigonometricFunctions: Set<string> = new Set(["sin", "cos", "tan", "asin", "acos", "atan", "atan2"]);

/**
 * true if tokens contain a percentage: the tokens, their children and the operands of the binary expressions
 * @param arena
 * @param tokens
 */
function containsPercentage(arena: AstArena, tokens: Token[]): boolean {
    for (const token of tokens) {
        if (arena.dataTypes[token] === EnumToken.PercentageTokenType) {
            return true;
        }

        if (
            arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType &&
            containsPercentage(arena, [arena.field(token, TokenField.L), arena.field(token, TokenField.R)])
        ) {
            return true;
        }

        if (arena.firstToken[token] !== 0 && containsPercentage(arena, arena.tokens(token))) {
            return true;
        }
    }

    return false;
}

/**
 * true if a token type is a percentage or a dimension: not a number (`sqrt(10%)`, `pow(2px, 2)` are not computed)
 * @param type
 */
function isDimensionType(type: EnumToken): boolean {
    return type !== EnumToken.NumberTokenType && numericTokenTypes.has(type);
}

/**
 * compute a math function. null when it cannot be computed
 */
export function evaluateFunc(arena: AstArena, token: Token): Token[] | null {
    const values: Token[] = arena.tokens(token);
    const name: string = arena.resolveString(arena.stringValue[token]);

    switch (name) {
        case "sin":
        case "cos":
        case "tan":
        case "asin":
        case "acos":
        case "atan":
        case "abs":
        case "sign":
        case "sqrt":
        case "exp": {
            // the trigonometric functions do not accept percentages: sin(10%), sin(10% + 1deg) are not computed
            if (trigonometricFunctions.has(name) && containsPercentage(arena, values)) {
                return null;
            }

            // the argument is evaluated on a copy: the function is returned unchanged when it cannot be computed
            const args: Token[] = values.map((value: Token): Token => arena.clone(value, true));
            const value: Token[] = evaluateTokens(arena, args);

            // the argument of sin(), cos() and tan() is a number of radians or an angle, converted to radians once it
            // is computed: the numbers of the expression are not angles (`sin(pi / 4)`)
            if ((name === "sin" || name === "cos" || name === "tan") && value.length === 1) {
                if (arena.dataTypes[value[0]] === EnumToken.AngleTokenType) {
                    toRadians(arena, value[0]);
                }
            }

            const valueType: EnumToken = arena.dataTypes[value[0]];

            // the type of the argument: sin(), cos() and tan() accept a number or an angle, the inverse functions,
            // sqrt() and exp() a number (or a constant: e, pi, ...). a percentage or a dimension is not computed
            if (
                value.length !== 1 ||
                ((name === "sin" || name === "cos" || name === "tan") &&
                    isDimensionType(valueType) &&
                    valueType !== EnumToken.AngleTokenType) ||
                ((name === "asin" || name === "acos" || name === "atan" || name === "sqrt" || name === "exp") &&
                    isDimensionType(valueType))
            ) {
                return null;
            }

            let val: number =
                arena.dataTypes[value[0]] === EnumToken.NumberTokenType ||
                arena.dataTypes[value[0]] === EnumToken.AngleTokenType ||
                arena.dataTypes[value[0]] === EnumToken.PercentageTokenType
                    ? (getValue(arena, value[0]) as number)
                    : (getValue(arena, value[0]) as number);

            // @ts-ignore
            const computed: number = Math[name](val);

            return [
                name === "asin" || name === "acos" || name === "atan"
                    ? tokenAt(arena, EnumToken.AngleTokenType, value[0], computed, "rad")
                    : tokenAt(
                          arena,
                          numbers.has(name) ? EnumToken.NumberTokenType : arena.dataTypes[value[0]],
                          value[0],
                          computed,
                          // `abs(-1px)` is `1px`
                          name === "abs" && arena.unit[value[0]] !== 0
                              ? arena.resolveString(arena.unit[value[0]])
                              : undefined,
                      ),
            ];
        }

        case "hypot": {
            const chi = values.filter(
                (t) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommaTokenType,
            );

            let all: number[] = [];
            let ref = chi[0];
            let value: number = 0;

            for (let i = 0; i < chi.length; i++) {
                const val = getValue(arena, chi[i]) as number;

                // the arguments have the same type and the same unit: `hypot(3px, 4em)` is not computed
                if (
                    Number.isNaN(val) ||
                    arena.dataTypes[chi[i]] !== arena.dataTypes[ref] ||
                    arena.unit[chi[i]] !== arena.unit[ref]
                ) {
                    return null;
                }

                all.push(val);
                value += val * val;
            }

            const result: Token = arena.clone(ref, true);

            setNumericValue(arena, result, Math.hypot(...all));
            arena.copyLocation(result, token);
            return [result];
        }

        case "mod":
        case "atan2":
        case "pow":
        case "rem": {
            {
                const first: Token = arena.firstToken[token];
                const typ: EnumToken = first === 0 ? 0 : arena.dataTypes[first];

                for (let t = first === 0 ? 0 : arena.nextSibling[first]; t !== 0; t = arena.nextSibling[t]) {
                    if (
                        arena.dataTypes[t] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[t] === EnumToken.CommaTokenType ||
                        arena.dataTypes[t] === EnumToken.CommentTokenType
                    ) {
                        continue;
                    }

                    // the units are the same: `mod(5px, 3em)` is not computed. the angles of atan2() are converted
                    if (
                        arena.dataTypes[t] !== typ ||
                        (arena.unit[t] !== arena.unit[first] &&
                            (name !== "atan2" || typ !== EnumToken.AngleTokenType))
                    ) {
                        return null;
                    }
                }

                // pow() accepts numbers. the trigonometric functions do not accept percentages
                if (
                    (name === "pow" && isDimensionType(typ)) ||
                    (name === "atan2" && containsPercentage(arena, values))
                ) {
                    return null;
                }
            }
            const chi = values.filter(
                (t) =>
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType,
            );

            if (name === "atan2") {
                for (let i = 0; i < chi.length; i++) {
                    toRadians(arena, chi[i]);
                }
            }

            // https://developer.mozilla.org/en-US/docs/Web/CSS/mod
            const v1: Token[] = evaluateTokens(arena, [chi[0]]);
            const v2: Token[] = evaluateTokens(arena, [chi[2]]);
            const val1 = getValue(arena, v1[0]) as number;
            const val2 = getValue(arena, v2[0]) as number;
            const result: Token = arena.clone(v1[0], true);

            if (name === "rem") {
                setNumericValue(arena, result, +(val1 % val2).toFixed(rem(val1, val2)));
                return [result];
            }

            arena.copyLocation(result, token);

            if (name === "pow") {
                setNumericValue(arena, result, Math.pow(val1, val2));
                return [result];
            }

            if (name === "atan2") {
                arena.dataTypes[result] = EnumToken.AngleTokenType;
                // inlined: arena.setUnitString(result, "rad")
                arena.unit[result] = "rad" == null ? 0 : arena.internString("rad");
                setNumericValue(arena, result, Math.atan2(val1, val2));
                return [result];
            }

            setNumericValue(arena, result, val2 === 0 ? val1 : val1 - Math.floor(val1 / val2) * val2);
            return [result];
        }

        case "clamp":
            arena.setTokenList(token, values);

            return [token];

        case "log":
        case "round":
        case "min":
        case "max": {
            const strategy =
                name === "round" && values.length > 0 && arena.dataTypes[values[0]] === EnumToken.IdenTokenType
                    ? arena.resolveString(arena.stringValue[values.shift() as Token])
                    : null;
            const valuesMap = new Map();

            for (const curr of values) {
                if (
                    arena.dataTypes[curr] === EnumToken.CommaTokenType ||
                    arena.dataTypes[curr] === EnumToken.WhitespaceTokenType ||
                    arena.dataTypes[curr] === EnumToken.CommentTokenType
                ) {
                    continue;
                }

                // the argument is evaluated on a copy: the function is returned unchanged when it cannot be computed
                const result: Token[] = evaluateTokens(arena, [arena.clone(curr, true)]);

                const key: string = arena.dataTypes[result[0]] + arena.resolveString(arena.unit[result[0]]);

                if (!valuesMap.has(key)) {
                    valuesMap.set(key, []);
                }

                valuesMap.get(key)!.push(result[0]);
            }

            if (valuesMap.size === 1) {
                const values = valuesMap.values().next().value as Token[];

                if (name === "log") {
                    // log() accepts numbers
                    if (isDimensionType(arena.dataTypes[values[0]])) {
                        return null;
                    }

                    const val1 = getValue(arena, values[0]) as number;
                    const val2 = values.length === 2 ? (getValue(arena, values[1]) as number) : null;
                    const result: Token = arena.clone(values[0], true);

                    // the natural logarithm without a base
                    setNumericValue(arena, result, val2 === null ? Math.log(val1) : Math.log(val1) / Math.log(val2));
                    arena.copyLocation(result, token);
                    return [result];
                }

                if (name === "min" || name === "max") {
                    let val = getValue(arena, values[0]) as number;
                    let val2: number = val;
                    let ret = values[0];

                    for (const curr of values.slice(1)) {
                        val2 = getValue(arena, curr) as number;

                        if (val2 < val && name === "min") {
                            val = val2;
                            ret = curr;
                        } else if (val2 > val && name === "max") {
                            val = val2;
                            ret = curr;
                        }
                    }

                    return [ret];
                }

                if (name === "round") {
                    // the step is 1 when it is omitted, the value is a number
                    if (values.length === 1 && isDimensionType(arena.dataTypes[values[0]])) {
                        return null;
                    }

                    const step: number = values.length === 1 ? 1 : Math.abs(getValue(arena, values[1]) as number);
                    const quotient: number = (getValue(arena, values[0]) as number) / step;
                    // `nearest` is the default strategy
                    const val: number =
                        (strategy === "up"
                            ? Math.ceil(quotient)
                            : strategy === "down"
                              ? Math.floor(quotient)
                              : strategy === "to-zero"
                                ? Math.trunc(quotient)
                                : Math.round(quotient)) * step;

                    const result: Token = arena.clone(values[0], true);

                    setNumericValue(arena, result, val);
                    arena.copyLocation(result, token);
                    return [result];
                }
            }
        }
    }

    return [token];
}

/**
 * convert BinaryExpression into an array
 * @param arena
 * @param token
 */
export function inlineExpression(arena: AstArena, token: Token): Token[] {
    const terms: Array<[boolean, Token]> = [];

    collectTerms(arena, token, false, terms);

    // the first term is preceded by `-` when it is subtracted
    const result: Token[] = [];

    for (let i = 0; i < terms.length; i++) {
        const [negative, term] = terms[i];

        if (i > 0 || negative) {
            result.push(tokenAt(arena, negative ? EnumToken.Sub : EnumToken.Add, term));
        }

        result.push(term);
    }

    return result;
}

/**
 * the terms of a sum, with their sign: the sign of a subtracted sum is distributed to its terms, `a - (b + c)` is
 * `a - b - c`, `a - (b - c)` is `a - b + c`. the products and the quotients are terms
 * @param arena
 * @param token
 * @param negative the term is subtracted
 * @param terms
 */
function collectTerms(arena: AstArena, token: Token, negative: boolean, terms: Array<[boolean, Token]>): void {
    if (arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType) {
        const op: EnumToken = arena.numericValue[token];

        if (op === EnumToken.Add || op === EnumToken.Sub) {
            collectTerms(arena, arena.field(token, TokenField.L), negative, terms);
            collectTerms(arena, arena.field(token, TokenField.R), op === EnumToken.Sub ? !negative : negative, terms);
            return;
        }

        if (op === EnumToken.Mul) {
            const left: Token = arena.field(token, TokenField.L);
            const right: Token = arena.field(token, TokenField.R);

            if (isNegativeOne(arena, left)) {
                collectTerms(arena, right, !negative, terms);
                return;
            }

            if (isNegativeOne(arena, right)) {
                collectTerms(arena, left, !negative, terms);
                return;
            }
        }
    }

    terms.push([negative, token]);
}

/**
 * true if the token is the number `-1`
 */
function isNegativeOne(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.NumberTokenType &&
        arena.unit[token] === 0 &&
        !arena.hasFraction(token) &&
        arena.numericValue[token] === -1
    );
}

/**
 * evaluate expression
 * @param arena
 * @param token
 */
function evaluateExpression(arena: AstArena, token: Token, terms: Token[] | null = null): Token {
    if (arena.dataTypes[token] !== EnumToken.BinaryExpressionTokenType) {
        return token;
    }

    const op: ArithmeticOperator = arena.numericValue[token] as ArithmeticOperator;

    if ((op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) && terms === null) {
        const signedTerms: Array<[boolean, Token]> = [];
        collectTerms(arena, token, false, signedTerms);

        if (
            signedTerms.length > 1 &&
            signedTerms.every(([, term]: [boolean, Token]): boolean => numericTokenTypes.has(arena.dataTypes[term]))
        ) {
            const values: Token[] = [];

            for (const [negative, term] of signedTerms) {
                let value: Token = arena.clone(term, true);

                if (negative) {
                    value = doEvaluate(
                        arena,
                        value,
                        tokenAt(arena, EnumToken.NumberTokenType, value, -1),
                        EnumToken.Mul,
                    );
                }

                if (arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType) {
                    values.length = 0;
                    break;
                }

                values.push(value);
            }

            if (
                values.length === signedTerms.length &&
                values.every((value: Token): boolean => canConvertUnits(arena, value, values[0]))
            ) {
                return shortestSum(arena, values, values);
            }
        }
    }

    // the terms of the sum that contains the operation, see doEvaluate(). the operands of a product or a quotient are
    // other sums
    let sum: Token[] | null = null;

    if (op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) {
        if (terms === null) {
            const collected: Array<[boolean, Token]> = [];

            collectTerms(arena, token, false, collected);
            terms = collected.map(([, term]: [boolean, Token]): Token => term);
        }

        sum = terms;
    }

    let l: Token = arena.field(token, TokenField.L);
    let r: Token = arena.field(token, TokenField.R);

    if (arena.dataTypes[r] === EnumToken.BinaryExpressionTokenType) {
        r = evaluateExpression(arena, r, sum);
    }

    if (arena.dataTypes[l] === EnumToken.BinaryExpressionTokenType) {
        l = evaluateExpression(arena, l, sum);
    }

    if (op === EnumToken.Div && isPositiveNumber(arena, r)) {
        return divideByNumber(arena, l, r);
    }

    return doEvaluate(arena, l, r, op, sum);
}

/**
 * true if the token is a number larger than zero
 */
function isPositiveNumber(arena: AstArena, token: Token): boolean {
    const type: EnumToken = arena.dataTypes[token];

    return (
        arena.unit[token] === 0 &&
        (type === EnumToken.NumberTokenType || type === EnumToken.FractionTokenType) &&
        (getValue(arena, token) as number) > 0
    );
}

/**
 * divide a value by a number: a sum is divided term by term when each term can be divided
 */
function divideByNumber(arena: AstArena, numerator: Token, divisor: Token): Token {
    if (arena.dataTypes[numerator] === EnumToken.BinaryExpressionTokenType) {
        const op: EnumToken = arena.numericValue[numerator];

        if (op === EnumToken.Add || op === EnumToken.Plus || op === EnumToken.Sub) {
            const terms: Array<[boolean, Token]> = [];
            collectTerms(arena, numerator, false, terms);

            if (!terms.every(([, term]: [boolean, Token]): boolean => canDivideByNumber(arena, term))) {
                return doEvaluate(arena, numerator, divisor, EnumToken.Div);
            }

            let result: Token | null = null;

            for (const [negative, term] of terms) {
                const value: Token = divideByNumber(arena, arena.clone(term, true), arena.clone(divisor, true));

                if (result === null) {
                    result = negative
                        ? doEvaluate(arena, tokenAt(arena, EnumToken.NumberTokenType, value, -1), value, EnumToken.Mul)
                        : value;
                    continue;
                }

                result = doEvaluate(arena, result, value, negative ? EnumToken.Sub : EnumToken.Add);
            }

            if (result !== null) {
                return result;
            }
        }
    }

    if (
        (arena.dataTypes[numerator] === EnumToken.MathFunctionTokenType ||
            arena.dataTypes[numerator] === EnumToken.FunctionTokenType) &&
        (equalsIgnoreCase(arena.resolveString(arena.stringValue[numerator]), "min") ||
            equalsIgnoreCase(arena.resolveString(arena.stringValue[numerator]), "max"))
    ) {
        if (!canDivideByNumber(arena, numerator)) {
            return doEvaluate(arena, numerator, divisor, EnumToken.Div);
        }

        const children: Token[] = [];
        let argument: Token[] = [];

        for (const child of arena.tokens(numerator)) {
            if (arena.dataTypes[child] === EnumToken.CommaTokenType) {
                const expression: Token | null = buildExpression(
                    arena,
                    argument.map((token: Token): Token => arena.clone(token, true)),
                );

                if (expression === null) {
                    return doEvaluate(arena, numerator, divisor, EnumToken.Div);
                }

                children.push(divideByNumber(arena, expression, arena.clone(divisor, true)));
                children.push(arena.createToken(EnumToken.CommaTokenType));
                argument = [];
                continue;
            }

            argument.push(child);
        }

        const expression: Token | null = buildExpression(
            arena,
            argument.map((token: Token): Token => arena.clone(token, true)),
        );

        if (expression === null) {
            return doEvaluate(arena, numerator, divisor, EnumToken.Div);
        }

        children.push(divideByNumber(arena, expression, arena.clone(divisor, true)));

        const result: Token = arena.clone(numerator, true);

        arena.setTokenList(result, children);

        const args: Token[] = children.filter(
            (child: Token): boolean => arena.dataTypes[child] !== EnumToken.CommaTokenType,
        );
        const factored: Token | null = factorCommonFraction(arena, result, args);

        if (
            factored !== null &&
            renderValue(arena, factored, minifyOptions, Object.create(null)).length <
                renderValue(arena, result, minifyOptions, Object.create(null)).length
        ) {
            return factored;
        }

        return result;
    }

    return doEvaluate(arena, numerator, divisor, EnumToken.Div);
}

/**
 * the arguments of `min()` or `max()` are fractions with the same denominator: the denominator is moved out of the
 * function. null otherwise
 */
function factorCommonFraction(arena: AstArena, token: Token, args: Token[]): Token | null {
    if (args.length < 2) {
        return null;
    }

    let denominator: Token | null = null;
    let denominatorValue: number | null = null;
    const numerators: Token[] = [];

    for (const arg of args) {
        const fraction: Token = arena.getFraction(arg);

        if (fraction === 0) {
            return null;
        }

        const numeratorValue: number | null = getValue(arena, arena.firstChild[fraction]);
        const denominatorToken: Token = arena.lastChild[fraction];
        const value: number | null = getValue(arena, denominatorToken);

        if (
            arena.dataTypes[denominatorToken] !== EnumToken.NumberTokenType ||
            arena.unit[denominatorToken] !== 0 ||
            numeratorValue === null ||
            !Number.isFinite(numeratorValue) ||
            value === null ||
            !Number.isFinite(value) ||
            value === 0
        ) {
            return null;
        }

        const [reducedNumerator, divisor] = simplify(numeratorValue, value);

        if (divisor <= 1 || (denominatorValue !== null && divisor !== denominatorValue)) {
            return null;
        }

        denominator ??= denominatorToken;
        denominatorValue = divisor;

        const numeratorToken: Token = arena.clone(arg, true);

        setNumericValue(arena, numeratorToken, reducedNumerator);
        numerators.push(numeratorToken);
    }

    if (denominator === null || denominatorValue === null) {
        return null;
    }

    const commonDenominator: Token = arena.clone(denominator, true);

    setNumericValue(arena, commonDenominator, denominatorValue);

    const children: Token[] = [];

    for (let i = 0; i < numerators.length; i++) {
        if (i > 0) {
            children.push(arena.createToken(EnumToken.CommaTokenType));
        }

        children.push(numerators[i]);
    }

    const minMax: Token = arena.clone(token, true);

    arena.setTokenList(minMax, children);

    const result: Token = arena.createBinaryExpression(EnumToken.Div, minMax, commonDenominator);

    arena.spanLocation(result, token, denominator);
    return result;
}

/**
 * true if the value, or each term of a sum, can be divided by a number
 */
function canDivideByNumber(arena: AstArena, numerator: Token): boolean {
    if (arena.dataTypes[numerator] === EnumToken.BinaryExpressionTokenType) {
        const op: EnumToken = arena.numericValue[numerator];

        if (op !== EnumToken.Add && op !== EnumToken.Plus && op !== EnumToken.Sub) {
            return false;
        }

        const terms: Array<[boolean, Token]> = [];
        collectTerms(arena, numerator, false, terms);
        return terms.every(([, term]: [boolean, Token]): boolean => canDivideByNumber(arena, term));
    }

    if (
        (arena.dataTypes[numerator] === EnumToken.MathFunctionTokenType ||
            arena.dataTypes[numerator] === EnumToken.FunctionTokenType) &&
        (equalsIgnoreCase(arena.resolveString(arena.stringValue[numerator]), "min") ||
            equalsIgnoreCase(arena.resolveString(arena.stringValue[numerator]), "max"))
    ) {
        let argument: Token[] = [];

        for (const child of arena.tokens(numerator)) {
            if (arena.dataTypes[child] === EnumToken.CommaTokenType) {
                const expression: Token | null = buildExpression(
                    arena,
                    argument.map((token: Token): Token => arena.clone(token, true)),
                );

                if (expression === null || !canDivideByNumber(arena, expression)) {
                    return false;
                }

                argument = [];
                continue;
            }

            argument.push(child);
        }

        const expression: Token | null = buildExpression(
            arena,
            argument.map((token: Token): Token => arena.clone(token, true)),
        );
        return expression !== null && canDivideByNumber(arena, expression);
    }

    return isScalarToken(arena, numerator);
}

/**
 * the operators of a calculation
 */
const operators: Set<EnumToken> = new Set([
    EnumToken.Add,
    EnumToken.Plus,
    EnumToken.Sub,
    EnumToken.Mul,
    EnumToken.Div,
    EnumToken.Star,
]);

/**
 * true if a token is an operator of a calculation: `+`, `-`, `*`, `/`
 * @param arena
 * @param token
 */
function isOperator(arena: AstArena, token: Token): boolean {
    return (
        operators.has(arena.dataTypes[token]) ||
        (arena.dataTypes[token] === EnumToken.LiteralTokenType &&
            (arena.stringEquals(arena.stringValue[token], "+") ||
                arena.stringEquals(arena.stringValue[token], "-") ||
                arena.stringEquals(arena.stringValue[token], "*") ||
                arena.stringEquals(arena.stringValue[token], "/")))
    );
}

/**
 * true if tokens are a calculation: a value, or values separated by operators (`1px + 2px`). several values separated
 * by whitespace are not a calculation (`1fr 2fr`)
 * @param arena
 * @param tokens the tokens, without the whitespace and the comments
 */
function isCalculation(arena: AstArena, tokens: Token[]): boolean {
    for (let i = 0; i < tokens.length; i++) {
        if (isOperator(arena, tokens[i]) !== (i % 2 === 1)) {
            return false;
        }
    }

    return tokens.length % 2 === 1;
}

/**
 * true if a token is a number, a percentage or a dimension whose value is 0
 * @param arena
 * @param token
 */
function isZero(arena: AstArena, token: Token): boolean {
    return (
        numericTokenTypes.has(arena.dataTypes[token]) && !arena.hasFraction(token) && arena.numericValue[token] === 0
    );
}

/**
 * true if a zero can be removed from a sum: the type of the result does not depend on it
 */
function canDropZeroTerm(arena: AstArena, zero: Token, terms: Array<[boolean, Token]>): boolean {
    const type: EnumToken = arena.dataTypes[zero];

    if (type === EnumToken.NumberTokenType || type === EnumToken.PercentageTokenType) {
        return true;
    }

    for (let i = 0; i < terms.length; i++) {
        const term: Token = terms[i][1];

        if (
            term === zero ||
            arena.dataTypes[term] === EnumToken.NumberTokenType ||
            arena.dataTypes[term] === EnumToken.PercentageTokenType
        ) {
            continue;
        }

        if (canAdd(arena, zero, term)) {
            return true;
        }
    }

    return false;
}

/**
 * true if a zero can be added to every term of a sum: it is dropped without changing the type of the sum
 * @param arena
 * @param zero
 * @param terms the terms of the sum
 */
function fitsSum(arena: AstArena, zero: Token, terms: Token[]): boolean {
    for (const term of terms) {
        if (term !== zero && !canAdd(arena, zero, term)) {
            return false;
        }
    }

    return true;
}

/**
 * true if the token is an operand of a calculation: a number, a dimension, a percentage, a constant or a math
 * function
 */
function isScalarToken(arena: AstArena, token: Token): boolean {
    const typ: EnumToken = arena.dataTypes[token];

    return (
        arena.unit[token] !== 0 ||
        typ === EnumToken.MathFunctionTokenType ||
        (typ === EnumToken.FunctionTokenType && mathFuncs.includes(arena.resolveString(arena.stringValue[token]))) ||
        (typ === EnumToken.IdenTokenType &&
            // @ts-ignore
            typeof Math[arena.resolveString(arena.stringValue[token]).toUpperCase()] === "number") ||
        (typ === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[token]) === "NaN") ||
        (typ === EnumToken.IdenTokenType &&
            (equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "Infinity") ||
                equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "-Infinity"))) ||
        typ === EnumToken.NumberTokenType ||
        typ === EnumToken.FractionTokenType ||
        typ === EnumToken.PercentageTokenType ||
        typ === EnumToken.NaNTokenType ||
        typ === EnumToken.InfinityTokenType ||
        typ === EnumToken.NegativeInfinityTokenType
    );
}

/**
 *
 * generate a binary expression tree. the expression is well formed: the parser checks the operands and the operators
 * while it reads the tokens, see parseDeclaration()
 * @param arena
 * @param tokens
 */
export function buildExpression(arena: AstArena, tokens: Token[]): Token | null {
    const operands: Token[] = [];

    for (const token of tokens) {
        // the comments are not operands: `calc(1px /* c */ + 2px)`
        if (
            arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[token] === EnumToken.CommentTokenType
        ) {
            continue;
        }

        // the tokens of a list are the tokens of the expression, see factor()
        if (arena.dataTypes[token] === EnumToken.ListToken) {
            for (const t of arena.tokens(token)) {
                if (
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType
                ) {
                    operands.push(t);
                }
            }

            continue;
        }

        operands.push(token);
    }

    return factor(arena, factor(arena, operands, ["/", "*"]), ["+", "-"])[0];
}

/**
 * the token type of an operator
 */
function getArithmeticOperation(
    op: "+" | "-" | "/" | "*",
): EnumToken.Mul | EnumToken.Div | EnumToken.Add | EnumToken.Sub {
    if (op === "+") {
        return EnumToken.Add;
    }

    if (op === "-") {
        return EnumToken.Sub;
    }

    if (op === "/") {
        return EnumToken.Div;
    }

    return EnumToken.Mul;
}

/**
 *
 * generate a binary expression tree
 * @param arena
 * @param token
 */
function factorToken(arena: AstArena, token: Token): Token {
    const typ: EnumToken = arena.dataTypes[token];

    if (
        typ === EnumToken.ParensTokenType ||
        ((typ === EnumToken.MathFunctionTokenType || typ === EnumToken.FunctionTokenType) &&
            arena.resolveString(arena.stringValue[token]) === "calc")
    ) {
        return buildExpression(arena, arena.tokens(token)) ?? token;
    }

    return token;
}

/**
 * generate a binary expression tree
 * @param arena
 * @param tokens
 * @param ops
 */
function factor(arena: AstArena, tokens: Token[], ops: Array<"+" | "-" | "/" | "*">): Token[] {
    let isOp: boolean;
    const opList: EnumToken[] = ops.map((x) => getArithmeticOperation(x));

    if (tokens.length === 1) {
        return [factorToken(arena, tokens[0])];
    }

    for (let i = 0; i < tokens.length; i++) {
        if (arena.dataTypes[tokens[i]] === EnumToken.ListToken) {
            tokens.splice(i, 1, ...arena.tokens(tokens[i]));
        }

        const typ: EnumToken = arena.dataTypes[tokens[i]];

        isOp = opList.includes(typ === EnumToken.Plus ? EnumToken.Add : typ);

        if (
            isOp ||
            typ === EnumToken.Star ||
            (typ === EnumToken.LiteralTokenType &&
                ops.includes(arena.resolveString(arena.stringValue[tokens[i]]) as "+"))
        ) {
            const op: EnumToken = isOp
                ? typ === EnumToken.Plus
                    ? EnumToken.Add
                    : typ
                : getArithmeticOperation(arena.resolveString(arena.stringValue[tokens[i]]) as "-" | "+" | "/" | "*");
            const expression: Token = arena.createBinaryExpression(
                op,
                factorToken(arena, tokens[i - 1]),
                factorToken(arena, tokens[i + 1]),
            );

            arena.spanLocation(expression, tokens[i - 1], tokens[i + 1]);
            tokens.splice(i - 1, 3, expression);

            i--;
        }
    }

    return tokens;
}
