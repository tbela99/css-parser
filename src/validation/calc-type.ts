/**
 * The type of a math function (CSS Values 4, "Type Checking"): the type of its result, a length, an angle, a number,
 * ..., checked against the type expected by the syntax. `width: atan2(1px, 2px)` is invalid: an angle is not a
 * length. `rotate: calc(10% + 1deg)` is invalid: the syntax of `rotate` does not accept percentages. the trigonometric
 * functions (`sin()`, `cos()`, `tan()`, `asin()`, `acos()`, `atan()`, `atan2()`) accept numbers and angles, not
 * percentages: `width: calc(sin(10%) * 1px)` is invalid.
 *
 * A type is the exponents of the base types (a length times a length is a length², divided by a length it is a
 * length). A percentage is a base type until it is added to another type: `10% + 1px` is a length (the percentage
 * is resolved against a length). The values that cannot be typed (`var()`, `env()`, an unknown function or unit) are
 * not checked.
 *
 * @module
 * @internal
 */

import { type AstArena, TokenField } from "../ast/arena.ts";
import { EnumToken } from "../ast/types.ts";
import type { Token } from "../@types/index.d.ts";

/**
 * index of a base type in a {@link CalcType}
 */
const enum Base {
    /**
     * `<length>`
     */
    Length = 0,
    /**
     * `<angle>`
     */
    Angle = 1,
    /**
     * `<time>`
     */
    Time = 2,
    /**
     * `<frequency>`
     */
    Frequency = 3,
    /**
     * `<resolution>`
     */
    Resolution = 4,
    /**
     * `<flex>`
     */
    Flex = 5,
    /**
     * `<percentage>`
     */
    Percent = 6,
    /**
     * the number of base types
     */
    Count = 7,
}

/**
 * the exponents of the base types, see {@link Base}
 */
type CalcType = number[];

/**
 * the type of a calculation: its type, and whether it contains a percentage
 */
interface Typed {
    /**
     * the type of the calculation
     */
    type: CalcType;
    /**
     * the calculation contains a percentage
     */
    percent: boolean;
}

/**
 * the value cannot be typed: it is not checked
 */
const UNKNOWN = "unknown";

/**
 * the type of a value: a type, {@link UNKNOWN}, or null when the value is invalid (`1px + 1deg`)
 */
type TypeResult = Typed | typeof UNKNOWN | null;

/**
 * the base type of the numeric token types
 */
const baseTypes: Map<EnumToken, Base> = new Map([
    [EnumToken.LengthTokenType, Base.Length],
    [EnumToken.AngleTokenType, Base.Angle],
    [EnumToken.TimeTokenType, Base.Time],
    [EnumToken.FrequencyTokenType, Base.Frequency],
    [EnumToken.ResolutionTokenType, Base.Resolution],
    [EnumToken.FlexTokenType, Base.Flex],
    [EnumToken.PercentageTokenType, Base.Percent],
]);

/**
 * the keywords that are numbers in a calculation
 */
const numberKeywords: Set<string> = new Set(["e", "pi", "infinity", "-infinity", "nan"]);

/**
 * the math functions that are not calculations: their arguments are not checked
 */
const notCalculations: Set<string> = new Set(["minmax", "repeat", "fit-content"]);

/**
 * the type of a number
 */
function numberType(percent: boolean = false): Typed {
    return { type: new Array(Base.Count).fill(0), percent };
}

/**
 * the type of a dimension or a percentage
 * @param base
 */
function baseType(base: Base): Typed {
    const typed: Typed = numberType(base === Base.Percent);

    typed.type[base] = 1;
    return typed;
}

/**
 * true if two types are equal
 * @param a
 * @param b
 */
function equals(a: CalcType, b: CalcType): boolean {
    for (let i: number = 0; i < Base.Count; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }

    return true;
}

/**
 * the base type of a type that is a single base type with the exponent 1, -1 otherwise
 * @param type
 */
function single(type: CalcType): number {
    let base: number = -1;

    for (let i: number = 0; i < Base.Count; i++) {
        if (type[i] === 0) {
            continue;
        }

        if (type[i] !== 1 || base !== -1) {
            return -1;
        }

        base = i;
    }

    return base;
}

/**
 * add two types (`+`, `-`, the arguments of `min()`, `max()`, `clamp()`, ...): the types are the same, or one is a
 * percentage and the other is a base type (the percentage is resolved against it)
 * @param a
 * @param b
 */
function add(a: TypeResult, b: TypeResult): TypeResult {
    if (a === null || b === null) {
        return null;
    }

    if (a === UNKNOWN || b === UNKNOWN) {
        return UNKNOWN;
    }

    const percent: boolean = a.percent || b.percent;

    if (equals(a.type, b.type)) {
        return { type: a.type, percent };
    }

    const left: number = single(a.type);
    const right: number = single(b.type);

    if (left === Base.Percent && right !== -1) {
        return { type: b.type, percent };
    }

    if (right === Base.Percent && left !== -1) {
        return { type: a.type, percent };
    }

    return null;
}

/**
 * multiply (`*`) or divide (`/`) two types: the exponents are added or subtracted
 * @param a
 * @param b
 * @param sign 1 to multiply, -1 to divide
 */
function multiply(a: TypeResult, b: TypeResult, sign: 1 | -1): TypeResult {
    if (a === null || b === null) {
        return null;
    }

    if (a === UNKNOWN || b === UNKNOWN) {
        return UNKNOWN;
    }

    const type: CalcType = a.type.slice();

    for (let i: number = 0; i < Base.Count; i++) {
        type[i] += sign * b.type[i];
    }

    return { type, percent: a.percent || b.percent };
}

/**
 * an argument of a math function: its type, and its name when it is an identifier (`none` of `clamp()`, the rounding
 * strategy of `round()`)
 */
interface Argument {
    /**
     * the type of the argument
     */
    typed: TypeResult;
    /**
     * the name of the argument when it is an identifier
     */
    ident: string | null;
}

/**
 * the arguments of a function: the tokens between the commas, without the whitespace and the comments
 * @param arena
 * @param token
 */
function argumentsOf(arena: AstArena, token: Token): Token[][] {
    const args: Token[][] = [[]];

    for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
        const type: EnumToken = arena.dataTypes[child];

        if (type === EnumToken.CommaTokenType) {
            args.push([]);
        } else if (type !== EnumToken.WhitespaceTokenType && type !== EnumToken.CommentTokenType) {
            args[args.length - 1].push(child);
        }
    }

    return args;
}

/**
 * an argument of a function: a single value. a sequence of tokens is not typed
 * @param arena
 * @param tokens
 */
function argumentOf(arena: AstArena, tokens: Token[]): Argument {
    if (tokens.length !== 1) {
        return { typed: UNKNOWN, ident: null };
    }

    return {
        typed: tokenType(arena, tokens[0]),
        ident:
            arena.dataTypes[tokens[0]] === EnumToken.IdenTokenType
                ? arena.resolveString(arena.lowerStringId(arena.stringValue[tokens[0]]))
                : null,
    };
}

/**
 * the type of the arguments of a function, added (`min()`, `max()`, `clamp()`, `hypot()`, `mod()`, `atan2()`, ...)
 * @param args
 */
function sameType(args: Argument[]): TypeResult {
    if (args.length === 0) {
        return UNKNOWN;
    }

    let result: TypeResult = args[0].typed;

    for (let i: number = 1; i < args.length; i++) {
        result = add(result, args[i].typed);
    }

    return result;
}

/**
 * true if a type is a number (`sin()` accepts a number or an angle)
 * @param typed
 * @param angle accept an angle
 */
function isNumber(typed: TypeResult, angle: boolean = false): boolean {
    if (typed === UNKNOWN) {
        return true;
    }

    if (typed === null) {
        return false;
    }

    const base: number = single(typed.type);

    return base === -1 ? typed.type.every((exponent: number) => exponent === 0) : angle && base === Base.Angle;
}

/**
 * the type of a math function
 * @param name the name of the function, lowercase
 * @param args the arguments
 */
function functionType(name: string, args: Argument[]): TypeResult {
    switch (name) {
        case "calc":
        case "abs":
            return args.length === 1 ? args[0].typed : UNKNOWN;

        case "min":
        case "max":
        case "hypot":
        case "mod":
        case "rem":
            return sameType(args);

        case "clamp":
            // `none` is an argument of clamp()
            return sameType(args.filter((arg: Argument) => arg.ident !== "none"));

        case "round":
            // the rounding strategy: nearest, up, down, to-zero
            return sameType(
                args.length > 0 && args[0].ident !== null && !numberKeywords.has(args[0].ident)
                    ? args.slice(1)
                    : args,
            );

        case "sign": {
            const typed: TypeResult = args.length === 1 ? args[0].typed : UNKNOWN;

            return typed === null || typed === UNKNOWN ? typed : numberType(typed.percent);
        }

        case "sin":
        case "cos":
        case "tan":
        case "asin":
        case "acos":
        case "atan": {
            const typed: TypeResult = args.length === 1 ? args[0].typed : UNKNOWN;
            const trigonometric: boolean = name === "sin" || name === "cos" || name === "tan";

            // sin(), cos() and tan() accept a number or an angle, the inverse functions a number. a percentage is not
            // accepted: sin(10%), sin(10% + 1deg), sin(10% / 10%)
            if (!isNumber(typed, trigonometric) || (typed !== UNKNOWN && (typed as Typed).percent)) {
                return null;
            }

            if (typed === UNKNOWN) {
                return UNKNOWN;
            }

            const result: Typed = trigonometric ? numberType() : baseType(Base.Angle);

            result.percent = (typed as Typed).percent;
            return result;
        }

        case "atan2": {
            // the arguments have the same type: the angle of the vector (x, y). a percentage is not accepted
            const typed: TypeResult = sameType(args);

            if (typed === null || typed === UNKNOWN) {
                return typed;
            }

            if (typed.percent) {
                return null;
            }

            const result: Typed = baseType(Base.Angle);

            result.percent = typed.percent;
            return result;
        }

        case "pow":
        case "sqrt":
        case "log":
        case "exp": {
            let percent: boolean = false;

            for (const arg of args) {
                if (!isNumber(arg.typed)) {
                    return null;
                }

                if (arg.typed === UNKNOWN) {
                    return UNKNOWN;
                }

                percent ||= (arg.typed as Typed).percent;
            }

            return numberType(percent);
        }
    }

    return UNKNOWN;
}

/**
 * the type of a parsed math function token
 * @param arena
 * @param token
 */
function treeFunctionType(arena: AstArena, token: Token): TypeResult {
    const name: string = arena.resolveString(arena.lowerStringId(arena.stringValue[token]));

    if (notCalculations.has(name)) {
        return UNKNOWN;
    }

    return functionType(
        name,
        argumentsOf(arena, token).map((tokens: Token[]) => argumentOf(arena, tokens)),
    );
}

/**
 * the type of a math function that is a range of tokens: the function, its arguments and the closing parenthesis
 * (`atan2(` `10%` `,` `20%` `)`), the operators are tokens (`+`, `-`, `*`, `/`)
 */
class RangeParser {
    /**
     * the position of the next token
     */
    private index: number = 0;

    /**
     * @param arena the arena of the tokens
     */
    constructor(
        private readonly arena: AstArena,
        private readonly tokens: Token[],
    ) {}

    /**
     * the type of the range, {@link UNKNOWN} when it is not a single math function
     */
    parse(): TypeResult {
        const result: Argument = this.primary();

        this.skip();

        return this.index === this.tokens.length ? result.typed : UNKNOWN;
    }

    /**
     * the type of the token at the current position, skipping the whitespace and the comments
     */
    private peek(): EnumToken | null {
        this.skip();

        return this.index < this.tokens.length ? this.arena.dataTypes[this.tokens[this.index]] : null;
    }

    /**
     * skip the whitespace and the comments
     */
    private skip(): void {
        while (
            this.index < this.tokens.length &&
            (this.arena.dataTypes[this.tokens[this.index]] === EnumToken.WhitespaceTokenType ||
                this.arena.dataTypes[this.tokens[this.index]] === EnumToken.CommentTokenType)
        ) {
            this.index++;
        }
    }

    /**
     * the operator at the current position: `+`, `-`, `*`, `/`, null otherwise
     */
    private operator(): string | null {
        const type: EnumToken | null = this.peek();

        switch (type) {
            case EnumToken.Plus:
            case EnumToken.Add:
                return "+";
            case EnumToken.Sub:
                return "-";
            case EnumToken.Star:
            case EnumToken.Mul:
                return "*";
            case EnumToken.Div:
                return "/";
            case EnumToken.LiteralTokenType:
            case EnumToken.DelimTokenType: {
                const value: string = this.arena.resolveString(this.arena.stringValue[this.tokens[this.index]]);

                return value === "+" || value === "-" || value === "*" || value === "/" ? value : null;
            }
        }

        return null;
    }

    /**
     * a sum: products separated by `+` and `-`
     */
    private sum(): Argument {
        let result: Argument = this.product();

        for (let op: string | null = this.operator(); op === "+" || op === "-"; op = this.operator()) {
            this.index++;
            result = { typed: add(result.typed, this.product().typed), ident: null };
        }

        return result;
    }

    /**
     * a product: values separated by `*` and `/`
     */
    private product(): Argument {
        let result: Argument = this.primary();

        for (let op: string | null = this.operator(); op === "*" || op === "/"; op = this.operator()) {
            this.index++;
            result = { typed: multiply(result.typed, this.primary().typed, op === "*" ? 1 : -1), ident: null };
        }

        return result;
    }

    /**
     * a value: a number, a dimension, a keyword, a parenthesized sum or a function
     */
    private primary(): Argument {
        const type: EnumToken | null = this.peek();

        if (type === null) {
            return { typed: UNKNOWN, ident: null };
        }

        const token: Token = this.tokens[this.index];

        if (type === EnumToken.StartParensTokenType) {
            this.index++;

            const result: Argument = this.sum();

            if (this.peek() === EnumToken.EndParensTokenType) {
                this.index++;
            }

            return { typed: result.typed, ident: null };
        }

        if (type === EnumToken.MathFunctionTokenDefType) {
            this.index++;

            const name: string = this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]));
            const args: Argument[] = [];

            while (this.peek() !== null && this.peek() !== EndParens) {
                args.push(this.sum());

                if (this.peek() === EnumToken.CommaTokenType) {
                    this.index++;
                } else if (this.peek() !== EndParens) {
                    // not a calculation: the rest of the function is skipped
                    this.close(1);
                    return { typed: UNKNOWN, ident: null };
                }
            }

            this.index++;

            return { typed: notCalculations.has(name) ? UNKNOWN : functionType(name, args), ident: null };
        }

        this.index++;

        // a function that is not a math function (var(), env(), ...): not typed
        if (type === EnumToken.FunctionTokenDefType || isOpening(type)) {
            this.close(1);
            return { typed: UNKNOWN, ident: null };
        }

        return {
            typed: tokenType(this.arena, token),
            ident:
                type === EnumToken.IdenTokenType
                    ? this.arena.resolveString(this.arena.lowerStringId(this.arena.stringValue[token]))
                    : null,
        };
    }

    /**
     * skip the tokens up to the parenthesis that closes the current function
     * @param depth the number of open parentheses
     */
    private close(depth: number): void {
        while (this.index < this.tokens.length && depth > 0) {
            const type: EnumToken = this.arena.dataTypes[this.tokens[this.index++]];

            if (type === EnumToken.EndParensTokenType) {
                depth--;
            } else if (type === EnumToken.StartParensTokenType || isOpening(type)) {
                depth++;
            }
        }
    }
}

/**
 * the closing parenthesis
 */
const EndParens: EnumToken = EnumToken.EndParensTokenType;

/**
 * true if a token opens a function that is a range of tokens (`var(`, `env(`, `min(`, ...)
 * @param type
 */
function isOpening(type: EnumToken): boolean {
    return EnumToken[type]?.endsWith("DefType") ?? false;
}

/**
 * the type of a token of a calculation
 * @param arena
 * @param token
 */
function tokenType(arena: AstArena, token: Token): TypeResult {
    const type: EnumToken = arena.dataTypes[token];

    switch (type) {
        case EnumToken.NumberTokenType:
        case EnumToken.FractionTokenType:
        case EnumToken.InfinityTokenType:
        case EnumToken.NegativeInfinityTokenType:
        case EnumToken.NaNTokenType:
            return numberType();

        case EnumToken.IdenTokenType:
            return numberKeywords.has(arena.resolveString(arena.lowerStringId(arena.stringValue[token])))
                ? numberType()
                : UNKNOWN;

        case EnumToken.BinaryExpressionTokenType: {
            const l: TypeResult = tokenType(arena, arena.field(token, TokenField.L));
            const r: TypeResult = tokenType(arena, arena.field(token, TokenField.R));

            switch (arena.numericValue[token]) {
                case EnumToken.Add:
                case EnumToken.Sub:
                    return add(l, r);
                case EnumToken.Mul:
                    return multiply(l, r, 1);
                case EnumToken.Div:
                    return multiply(l, r, -1);
            }

            return UNKNOWN;
        }

        case EnumToken.ListTokenType:
        case EnumToken.ParensTokenType: {
            const args: Token[][] = argumentsOf(arena, token);

            return args.length === 1 ? argumentOf(arena, args[0]).typed : UNKNOWN;
        }

        case EnumToken.MathFunctionTokenType:
            return treeFunctionType(arena, token);
    }

    const base: Base | undefined = baseTypes.get(type);

    return base === undefined ? UNKNOWN : baseType(base);
}

/**
 * true if two values of a calculation can be added (`+`, `-`): they have the same type, or one is a percentage and the
 * other is a base type (`0% + 1px`, `0px + 1em`). `0px + 1s` and `0 + 1px` cannot be added. the values that cannot be
 * typed (`var()`) can be added
 * @param arena
 * @param a
 * @param b
 */
export function canAdd(arena: AstArena, a: Token, b: Token): boolean {
    return add(tokenType(arena, a), tokenType(arena, b)) !== null;
}

/**
 * the base types and the percentage types: `<length>` is a length, `<length-percentage>` a length or a percentage
 */
const expected: Map<string, { base: Base | null; percent: boolean }> = new Map([
    ["number", { base: null, percent: false }],
    ["integer", { base: null, percent: false }],
    ["zero", { base: null, percent: false }],
    ["percentage", { base: Base.Percent, percent: true }],
    ["length", { base: Base.Length, percent: false }],
    ["length-percentage", { base: Base.Length, percent: true }],
    ["angle", { base: Base.Angle, percent: false }],
    ["angle-percentage", { base: Base.Angle, percent: true }],
    ["time", { base: Base.Time, percent: false }],
    ["time-percentage", { base: Base.Time, percent: true }],
    ["frequency", { base: Base.Frequency, percent: false }],
    ["frequency-percentage", { base: Base.Frequency, percent: true }],
    ["resolution", { base: Base.Resolution, percent: false }],
    ["flex", { base: Base.Flex, percent: false }],
]);

/**
 * true if the type of a math function is the type of the syntax (`<angle>`, `<length-percentage>`, ...). the types
 * that are not checked (`<calc-sum>`, `<dimension>`, ...) and the values that cannot be typed are accepted
 * @param arena
 * @param token the math function: a parsed function, or a range of tokens (the function, its arguments and the
 * closing parenthesis)
 * @param syntax the type of the syntax: `angle`, `length-percentage`, ...
 */
export function matchesCalcType(arena: AstArena, token: Token | Token[], syntax: string): boolean {
    const target = expected.get(syntax);

    if (target === undefined) {
        return true;
    }

    // a parsed math function, or a range of tokens
    const typed: TypeResult = Array.isArray(token)
        ? new RangeParser(arena, token).parse()
        : arena.dataTypes[token] === EnumToken.MathFunctionTokenType
          ? tokenType(arena, token)
          : UNKNOWN;

    if (typed === UNKNOWN) {
        return true;
    }

    if (typed === null) {
        return false;
    }

    // a percentage of a type that does not accept percentages is not resolved: `rotate: atan2(10%, 20%)`
    if (typed.percent && !target.percent) {
        return false;
    }

    if (target.base === null) {
        return typed.type.every((exponent: number) => exponent === 0);
    }

    const base: number = single(typed.type);

    // a percentage type is a percentage, or the type the percentage is resolved against
    return base === target.base || (target.percent && base === Base.Percent);
}
