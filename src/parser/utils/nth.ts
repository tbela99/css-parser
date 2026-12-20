import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { EnumToken } from "../../ast/types.ts";

/**
 * an an+b expression
 */
export interface NthExpression {
    /**
     * `even`, `odd`, null for the other expressions
     */
    keyword: "even" | "odd" | null;
    /**
     * the step, null when the expression is an integer: `3`
     */
    a: number | null;
    /**
     * the offset, null when there is none: `2n`
     */
    b: number | null;
    /**
     * the number of tokens of the expression, the trailing whitespace is not counted
     */
    length: number;
}

/**
 * the An+B syntax: `even`, `odd`, `3`, `2n + 1`
 */
const nthPattern: RegExp = /^(?:(even|odd)|([+-]?\d+)|([+-]?\d*)n(?:\s*([+-])\s*(\d+))?)$/i;

/**
 * the pseudo classes whose argument is an an+b expression
 */
const nthFunctions: Set<string> = new Set([":nth-child", ":nth-last-child", ":nth-of-type", ":nth-last-of-type"]);

/**
 * true if the argument of a pseudo class function is an an+b expression
 * @param name the name of the function: `:nth-child`
 */
export function isNthFunction(name: string): boolean {
    return nthFunctions.has(name.toLowerCase());
}

/**
 * parse an an+b expression. the tokenizer splits the expression in many ways: `n-3` is an ident, `2n-3` a literal,
 * `2n- 3` a dimension and a number, `+n+3` a combinator, an ident and a number. the expression is matched against its
 * text
 * @param arena
 * @param tokens the expression ends at the last token or before the keyword `of`
 * @param start the index of the first token
 * @returns null when the tokens are not an an+b expression
 */
export function parseNth(arena: AstArena, tokens: Token[], start: number = 0): NthExpression | null {
    let text: string = "";
    let end: number = start;

    for (let i = start; i < tokens.length; i++) {
        const token: Token = tokens[i];
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.CommentTokenType || type === EnumToken.CDOCOMMTokenType) {
            continue;
        }

        if (type === EnumToken.WhitespaceTokenType) {
            if (text !== "") {
                text += " ";
            }

            continue;
        }

        if (type === EnumToken.NumberTokenType) {
            const value: number = arena.numericValue[token];

            // the sign of a positive number is not kept: `n+3` is the ident `n` followed by the number 3
            text += (text === "" || value < 0 || /[+-]\s*$/.test(text) ? "" : "+") + value;
        } else if (type === EnumToken.DimensionTokenType) {
            text += arena.numericValue[token] + arena.resolveString(arena.unit[token]);
        } else if (type === EnumToken.IdenTokenType || type === EnumToken.LiteralTokenType) {
            if (type === EnumToken.IdenTokenType && arena.stringEqualsIgnoreCase(arena.stringValue[token], "of")) {
                break;
            }

            text += arena.resolveString(arena.stringValue[token]);
        } else if (
            type === EnumToken.Add ||
            type === EnumToken.Plus ||
            type === EnumToken.NextSiblingCombinatorTokenType
        ) {
            // `+ n` is invalid: the whitespace that follows a combinator is already removed from the selectors
            if (text === "" && i + 1 < tokens.length && arena.getSpanEnd(token) !== arena.getSpanStart(tokens[i + 1])) {
                return null;
            }

            text += "+";
        } else if (type === EnumToken.Sub) {
            text += "-";
        } else {
            return null;
        }

        end = i + 1;
    }

    const match: RegExpExecArray | null = nthPattern.exec(text.trim());

    if (match === null) {
        return null;
    }

    const length: number = end - start;

    if (match[1] !== undefined) {
        return { keyword: match[1].toLowerCase() as "even" | "odd", a: null, b: null, length };
    }

    if (match[2] !== undefined) {
        return { keyword: null, a: null, b: +match[2], length };
    }

    return {
        keyword: null,
        a: match[3] === "" || match[3] === "+" ? 1 : match[3] === "-" ? -1 : +match[3],
        b: match[5] === undefined ? null : +(match[4] + match[5]),
        length,
    };
}
