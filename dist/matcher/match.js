/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken } from '../ast/types.js';
import { buildExpression } from '../ast/math/expression.js';
import { tokensMap } from '../syntax/constants.js';
import { parseString } from '../parser/parse.js';
import { SourceFile } from '../parser/source.js';
import { syntaxTokens, match, validationOptions, sourceOf, nodeTokens } from './utils.js';

// match css values against a syntax, from strings or from the ids of an arena. see files/syntax.md
function matchSyntax(syntax, ...args) {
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
function mathExpressions(arena, tokens, math) {
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        const type = arena.dataTypes[token];
        if (math) {
            if (type === EnumToken.Plus || type === EnumToken.Star) {
                arena.dataTypes[token] = tokensMap.get(type);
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
        const children = mathExpressions(arena, arena.tokens(token), math || type === EnumToken.MathFunctionTokenType);
        if ((type === EnumToken.MathFunctionTokenType &&
            arena.stringEqualsIgnoreCase(arena.stringValue[token], "calc")) ||
            (math && type === EnumToken.ParensTokenType)) {
            const expression = buildExpression(arena, children);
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
function matchValue(syntax, args, trace) {
    const syntaxes = syntaxTokens(syntax);
    if (typeof args[0] === "string") {
        const strict = args[1] === true;
        const errors = [];
        const { arena, tokens } = parseString(args[0], { parseColor: true, strict }, errors);
        // strict: a malformed value, like an unclosed function, does not match
        if (strict && errors.length > 0) {
            return { valid: false, errors, arena, tokens, trace: null };
        }
        // the expressions of the math functions are binary expressions, like the value of a declaration
        mathExpressions(arena, tokens, false);
        return match(arena, syntax, null, syntaxes, tokens, validationOptions(new SourceFile("", [], null), trace));
    }
    const arena = args[0];
    const id = args[1];
    return match(arena, syntax, null, syntaxes, nodeTokens(arena, id), validationOptions(sourceOf(arena, id), trace));
}
function isType(syntax, ...args) {
    return matchValue(syntax, args, false).valid;
}

export { isType, matchSyntax };
