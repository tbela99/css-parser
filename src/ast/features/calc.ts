import type { AstArena } from "../arena.ts";
import { numericTokenTypes, TokenField } from "../arena.ts";
import type { AstAtRule, AstNode, AstRule, ParserOptions, Token } from "../../@types/index.d.ts";
import { EnumAstNodeStatus, EnumToken, Features } from "../types.ts";
import { evaluate } from "../math/expression.ts";
import { FeatureWalkMode } from "./type.ts";
import { mathFuncs, isFunctionType } from "../../syntax/constants.ts";
import { ValueWalker } from "../walk.ts";
import { isInTemplate } from "../mixins/utils.ts";
import { renderValue } from "../../printer/render.ts";
import { minifyNumber } from "../../syntax/syntax.ts";

// the computed value is compared with the original one in its minified form
/**
 * the render options used to compare the length of the values
 */
const renderOptions = { minify: true };

/**
 * minified length of a token
 * @param arena
 * @param token
 */
function renderedLength(arena: AstArena, token: Token): number {
    // a fresh cache: the render memo would return a stale string once the token is updated
    return renderValue(arena, token, renderOptions, Object.create(null)).length;
}

/**
 * compute `calc()` and the other math functions, see {@link Features.COMPUTE_CALC_EXPRESSION}
 */
export class ComputeCalcExpressionFeature {
    /**
     * the node types the feature is applied to
     */
    public accept: Set<EnumToken> = new Set([EnumToken.RuleNodeType, EnumToken.AtRuleNodeType]);

    /**
     * the features run in ascending order
     */
    get ordering(): number {
        return 3;
    }

    /**
     * when the feature runs: before or after the children of the node are minified
     */
    get processMode(): FeatureWalkMode {
        return FeatureWalkMode.Post;
    }

    /**
     * add the feature to the list when it is enabled by the options
     */
    static register(options: ParserOptions): void {
        if ((options.features ?? Features.DEFAULT) & Features.COMPUTE_CALC_EXPRESSION) {
            // @ts-ignore
            options.featureList.push(new ComputeCalcExpressionFeature());
        }
    }

    /**
     * apply the feature to a node
     *
     * @param arena
     * @param ast
     */
    run(arena: AstArena, ast: AstRule | AstAtRule): AstNode | null {
        // the mixin and custom function bodies are templates: the expressions are computed once they are used
        if (!(arena.flags[ast] & EnumAstNodeStatus.HasChildren) || isInTemplate(arena, ast)) {
            return null;
        }

        for (let node = arena.firstChild[ast]; node !== 0; node = arena.nextSibling[node]) {
            if (arena.dataTypes[node] !== EnumToken.DeclarationNodeType) {
                continue;
            }

            if (!hasExpression(arena, node)) {
                continue;
            }

            // function tokens already evaluated, created on demand
            let set: Set<Token> | null = null;

            // inlined: arena.walkValues(node)
            for (const value of new ValueWalker(arena, node)) {
                // the parent of a detached token is the declaration
                const parent: Token = arena.getValueParent(value) || node;

                if (parent != null && arena.dataTypes[parent] === EnumToken.BinaryExpressionTokenType) {
                    continue;
                }

                const typ: EnumToken = arena.dataTypes[value];

                if (typ === EnumToken.BinaryExpressionTokenType) {
                    const length: number = renderedLength(arena, value);
                    const result: Token[] = evaluate(arena, [value]);

                    try {
                        if (
                            result.length > 0 &&
                            result.reduce((acc: number, curr: Token) => acc + renderedLength(arena, curr), 0) <= length
                        ) {
                            arena.replaceToken(value, ...result);
                        }
                    } catch (e) {}
                    continue;
                }

                if (isFunctionType(typ)) {
                    set ??= new Set();

                    if (!set!.has(value)) {
                        set!.add(value);

                        if (parent != null) {
                            const name: string = arena.resolveString(arena.stringValue[value]);
                            // a malformed expression that a substituted function may complete is not evaluated:
                            // `calc(1px var(--op) 2px)`, see parseDeclaration()
                            const shouldEvaluate: boolean =
                                (arena.flags[value] & EnumAstNodeStatus.Malformed) === 0 &&
                                (typ === EnumToken.MathFunctionTokenType ||
                                    (typ === EnumToken.FunctionTokenType && mathFuncs.includes(name)));

                            if (shouldEvaluate) {
                                // the value is kept if the computed value is longer: calc(asin(2) * 1px)
                                const length: number = renderedLength(arena, value);
                                const cp: Token[] = name !== "calc" ? [value] : arena.tokens(value);
                                const values: Token[] = evaluate(arena, cp);

                                // fix a + -b into a - b
                                // inlined: arena.walkValues(values)
                                for (const value of new ValueWalker(arena, values)) {
                                    if (arena.dataTypes[value] === EnumToken.BinaryExpressionTokenType) {
                                        // inlined: arena.getRight(value)
                                        const r: Token = (
                                            arena.getChildAt(value, TokenField.R) == null
                                                ? null
                                                : arena.fieldTokens(value, TokenField.R)
                                        )![0];

                                        if (
                                            arena.numericValue[value] === EnumToken.Add &&
                                            // inlined: arena.isNumeric(r)
                                            numericTokenTypes.has(arena.dataTypes[r]) &&
                                            Math.sign(arena.numericValue[r]) === -1
                                        ) {
                                            arena.numericValue[value] = EnumToken.Sub;
                                            arena.numericValue[r] *= -1;
                                        }
                                    }
                                }

                                // the value is replaced by the computed tokens or wrapped into a calc() function
                                if (
                                    values.length === 1 &&
                                    arena.dataTypes[values[0]] !== EnumToken.BinaryExpressionTokenType
                                ) {
                                    const wrap: boolean =
                                        !isMathFunction(arena, parent) &&
                                        // inlined: arena.isNumeric(values[0])
                                        (!numericTokenTypes.has(arena.dataTypes[values[0]]) ||
                                            arena.hasFraction(values[0])) &&
                                        !(
                                            arena.dataTypes[values[0]] === EnumToken.MathFunctionTokenType ||
                                            (arena.dataTypes[values[0]] === EnumToken.FunctionTokenType &&
                                                mathFuncs.includes(arena.resolveString(arena.stringValue[values[0]])))
                                        );

                                    let computed: Token = wrap ? createCalc(arena, value, values) : values[0];

                                    // a fraction is replaced by its value when it is exact and shorter: calc(1/8) -> .125,
                                    // calc(100/3) is kept
                                    if (
                                        wrap &&
                                        arena.hasFraction(values[0]) &&
                                        +minifyNumber(arena.numericValue[values[0]]) === arena.numericValue[values[0]]
                                    ) {
                                        const quotient: Token = withoutFraction(arena, values[0]);

                                        if (renderedLength(arena, quotient) < renderedLength(arena, computed)) {
                                            computed = quotient;
                                        }
                                    }

                                    replaceIfShorter(arena, value, computed, length);
                                } else {
                                    replaceIfShorter(arena, value, createCalc(arena, value, values), length);
                                }
                            }
                        }
                    }
                }
            }
        }

        return null;
    }
}

/**
 * replace the value by the computed token unless it is longer than the value
 * @param arena
 * @param value
 * @param computed
 * @param length minified length of the value
 */
function replaceIfShorter(arena: AstArena, value: Token, computed: Token, length: number): void {
    if (renderedLength(arena, computed) <= length) {
        arena.replaceToken(value, computed);
    }
}

/**
 * the token is a math function
 * @param arena
 * @param token
 */
function isMathFunction(arena: AstArena, token: Token): boolean {
    return (
        arena.dataTypes[token] === EnumToken.MathFunctionTokenType ||
        (arena.dataTypes[token] === EnumToken.FunctionTokenType &&
            arena.resolveString(arena.stringValue[token]) === "calc")
    );
}

/**
 * copy of a numeric token without its fraction: 1/8 -> .125, 1px/8 -> .125px
 * @param arena
 * @param token numeric token with a fraction
 */
function withoutFraction(arena: AstArena, token: Token): Token {
    const quotient: Token = arena.createToken(arena.dataTypes[token], arena.numericValue[token]);

    arena.unit[quotient] = arena.unit[token];
    arena.copyLocation(quotient, token);
    return quotient;
}

/**
 * wrap tokens into a calc() function
 * @param arena
 * @param source token the location is copied from
 * @param values
 */
function createCalc(arena: AstArena, source: Token, values: Token[]): Token {
    const calc: Token = arena.createFunction(EnumToken.MathFunctionTokenType, "calc", values);

    arena.copyLocation(calc, source);
    return calc;
}

/**
 * true if a value token of the declaration is a function, an expression or has children: the values of the other
 * declarations are not walked
 * @param arena
 * @param node
 */
function hasExpression(arena: AstArena, node: AstNode): boolean {
    for (let token: Token = arena.firstToken[node]; token !== 0; token = arena.nextSibling[token]) {
        if (
            arena.dataTypes[token] === EnumToken.BinaryExpressionTokenType ||
            isFunctionType(arena.dataTypes[token]) ||
            arena.firstToken[token] !== 0 ||
            arena.firstChild[token] !== 0
        ) {
            return true;
        }
    }

    return false;
}
