// match css values against a syntax, from strings or from the ids of an arena. see files/syntax.md

import type { ErrorDescription, Token } from "../@types/index.d.ts";
import { EnumToken } from "../ast/types.ts";
import { buildExpression } from "../ast/math/expression.ts";
import { tokensMap } from "../syntax/constants.ts";
import { AstArena } from "../ast/arena.ts";
import { parseString } from "../parser/parse.ts";
import { SourceFile } from "../parser/source.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import type { MatchResult } from "./type.ts";
import { syntaxTokens, sourceOf, validationOptions, match, nodeTokens } from "./utils.ts";

/**
 * Match a css value against a syntax: a type (`<color>`), a declaration (`<'border'>`), a function (`<rgb()>`) or any
 * syntax of the [CSS value definition syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Values_and_units/Value_definition_syntax) used by mdn-data and @webref/css
 * (`<length> <color>?`, `[ left | right ] || <length>`).
 *
 * ```ts
 * import {matchSyntax} from '@tbela99/css-parser';
 *
 * console.log(matchSyntax('<color>', 'color-mix(in oklch, blue, lime)').valid); // true
 * console.log(matchSyntax('<length>{2}', '1px').errors); // why 1px is not valid
 * ```
 *
 * @param syntax the syntax
 * @param value the css value. a function that is open at the end of the value is closed: `rgb(1 2 3` is `rgb(1 2 3)`
 * @param strict reject the malformed value: a function that is open at the end of the value is not closed. false by
 * default
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
export function matchSyntax(syntax: string, value: string, strict?: boolean): MatchResult;

/**
 * Match a node of an arena against a syntax: the value of a declaration, or a token.
 *
 * ```ts
 * import {parse, matchSyntax} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     color: red;
 *     width: 10px;
 * }`);
 * const color = arena.firstChild[arena.firstChild[ast]];
 *
 * console.log(matchSyntax('<color>', arena, color).valid); // true
 * console.log(matchSyntax('<length>', arena, arena.firstToken[color]).valid); // false
 * ```
 *
 * @param syntax the syntax
 * @param arena the arena of the node
 * @param id a declaration (its value is matched) or a token
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
export function matchSyntax(syntax: string, arena: AstArena, id: number): MatchResult;

export function matchSyntax(
    syntax: string,
    ...args: [value: string, strict?: boolean] | [arena: AstArena, id: number]
): MatchResult {
    return matchValue(syntax, args, true);
}

/**
 * build the expressions of the math functions of a parsed value, like the parser does for a declaration value, see
 * {@link buildExpression}: `calc((1px + 2em) * 3)`, `min(1px, (2px + 1px))`. the operators of an expression are typed
 * @param arena
 * @param tokens
 * @param math the tokens are in a math function
 * @returns the tokens, an expression in parentheses is replaced by its binary expression
 */
function mathExpressions(arena: AstArena, tokens: Token[], math: boolean): Token[] {
    for (let i = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];
        const type: EnumToken = arena.dataTypes[token];

        if (math) {
            if (type === EnumToken.Plus || type === EnumToken.Star) {
                arena.dataTypes[token] = tokensMap.get(type) as EnumToken;
                continue;
            }

            if (type === EnumToken.LiteralTokenType && arena.resolveString(arena.stringValue[token]) === "/") {
                arena.dataTypes[token] = EnumToken.Div;
                continue;
            }
        }

        if (arena.firstToken[token] === 0) {
            continue;
        }

        const children: Token[] = mathExpressions(
            arena,
            arena.tokens(token),
            math || type === EnumToken.MathFunctionTokenType,
        );

        if (
            (type === EnumToken.MathFunctionTokenType &&
                arena.stringEqualsIgnoreCase(arena.stringValue[token], "calc")) ||
            (math && type === EnumToken.ParensTokenType)
        ) {
            const expression: Token | null = buildExpression(arena, children);

            if (expression !== null && type === EnumToken.ParensTokenType) {
                tokens[i] = expression;
                continue;
            }

            arena.setTokenList(token, expression === null ? children : [expression]);
            continue;
        }

        arena.setTokenList(token, children);
    }

    return tokens;
}

/**
 * {@link matchSyntax} and {@link isType}
 * @param syntax
 * @param args a value, or an arena and an id
 * @param trace capture the trace of the match: {@link isType} does not return it
 */
function matchValue(
    syntax: string,
    args: [value: string, strict?: boolean] | [arena: AstArena, id: number],
    trace: boolean,
): MatchResult {
    const syntaxes: ValidationToken[] = syntaxTokens(syntax);

    if (typeof args[0] === "string") {
        const strict: boolean = args[1] === true;
        const errors: ErrorDescription[] = [];
        const { arena, tokens } = parseString(args[0], { parseColor: true, strict }, errors);

        // strict: a malformed value, like an unclosed function, does not match
        if (strict && errors.length > 0) {
            return { valid: false, errors, arena, tokens, trace: null };
        }

        // the expressions of the math functions are binary expressions, like the value of a declaration
        mathExpressions(arena, tokens, false);

        return match(arena, syntax, null, syntaxes, tokens, validationOptions(new SourceFile("", [], null), trace));
    }

    const arena: AstArena = args[0];
    const id: number = args[1] as number;

    return match(arena, syntax, null, syntaxes, nodeTokens(arena, id), validationOptions(sourceOf(arena, id), trace));
}

/**
 * Test whether a css value matches a syntax, see {@link matchSyntax}.
 *
 * ```ts
 * import {isType} from '@tbela99/css-parser';
 *
 * console.log(isType('<color>', 'oklch(60% 0.2 250)')); // true
 * console.log(isType('<length-percentage>', 'auto')); // false
 * ```
 *
 * @param syntax the syntax
 * @param value the css value
 * @param strict reject the malformed value, see {@link matchSyntax}. false by default
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
export function isType(syntax: string, value: string, strict?: boolean): boolean;

/**
 * Test whether a node of an arena matches a syntax: the value of a declaration, or a token. use it in a visitor to
 * check a value before it is changed.
 *
 * ```ts
 * import {transform, isType} from '@tbela99/css-parser';
 *
 * const css = `
 * .a {
 *     color: red;
 *     width: 10px;
 * }`;
 *
 * const result = await transform(css, {
 *     visitor: {
 *         Declaration(arena, id) {
 *             if (isType('<color>', arena, id)) {
 *                 // the value is a color
 *             }
 *         },
 *     },
 * });
 * ```
 *
 * @param syntax the syntax
 * @param arena the arena of the node
 * @param id a declaration (its value is tested) or a token
 * @throws TypeError when the syntax references a type or a declaration that is not defined: `<width>`, `<'widht'>`
 */
export function isType(syntax: string, arena: AstArena, id: number): boolean;

export function isType(
    syntax: string,
    ...args: [value: string, strict?: boolean] | [arena: AstArena, id: number]
): boolean {
    return matchValue(syntax, args, false).valid;
}
