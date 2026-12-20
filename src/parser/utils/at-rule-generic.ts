import type { ErrorDescription, Token, ParserOptions } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { EnumToken } from "../../ast/types.ts";
import { isFunctionDefType, isFunctionType } from "../../syntax/constants.ts";
import { equalsIgnoreCase } from "./text.ts";

/**
 * the whitespace that follows the `and` and `or` of a condition is mandatory: `(color) and(hover)` is a function that
 * follows a condition, it is invalid. the values of the declarations and the arguments of the functions are not checked
 * @param arena
 * @param stream the tokens of the condition, the parentheses are not matched
 * @param options
 * @returns null when the condition does not contain such a function
 */
export function matchOperatorFunction(
    arena: AstArena,
    stream: Token[],
    options: ParserOptions,
): ErrorDescription | null {
    // the open parentheses, true when their content is not a condition
    const parens: boolean[] = [];
    let previous: EnumToken | null = null;

    for (const token of stream) {
        const type: EnumToken = arena.dataTypes[token];

        if (type === EnumToken.WhitespaceTokenType || type === EnumToken.CommentTokenType) {
            continue;
        }

        if (type === EnumToken.StartParensTokenType) {
            parens.push(false);
        } else if (isFunctionDefType(type)) {
            if (
                // a condition, or a media type: `screen and(color)`
                (previous === EnumToken.EndParensTokenType ||
                    (previous === EnumToken.IdenTokenType && parens.length === 0)) &&
                !parens.includes(true) &&
                (arena.stringEqualsIgnoreCase(arena.stringValue[token], "and") ||
                    arena.stringEqualsIgnoreCase(arena.stringValue[token], "or"))
            ) {
                return {
                    action: "drop",
                    message: `expecting a whitespace after '${arena.resolveString(arena.stringValue[token])}'`,
                    node: token,
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                    ],
                };
            }

            parens.push(true);
        } else if (type === EnumToken.EndParensTokenType) {
            parens.pop();
        } else if (type === EnumToken.ColonTokenType && parens.length > 0) {
            parens[parens.length - 1] = true;
        }

        previous = type;
    }

    return null;
}

/**
 * add the whitespace around the `and` and `or` of a condition that is kept as tokens, the condition of `if()` and the
 * value of `@custom-media`: `(color)and (hover)` is `(color) and (hover)`. the array is updated in place
 * @param arena
 * @param tokens
 */
export function separateOperators(arena: AstArena, tokens: Token[]): Token[] {
    for (let i = 0; i < tokens.length; i++) {
        const type: EnumToken = arena.dataTypes[tokens[i]];

        if (
            type === EnumToken.ParensTokenType ||
            (isFunctionType(type) &&
                (arena.stringEqualsIgnoreCase(arena.stringValue[tokens[i]], "media") ||
                    arena.stringEqualsIgnoreCase(arena.stringValue[tokens[i]], "supports")))
        ) {
            const children: Token[] = arena.tokens(tokens[i]);
            const count: number = children.length;

            if (separateOperators(arena, children).length !== count) {
                arena.setTokenList(tokens[i], children);
            }

            continue;
        }

        if (
            type !== EnumToken.IdenTokenType ||
            !(
                arena.stringEqualsIgnoreCase(arena.stringValue[tokens[i]], "and") ||
                arena.stringEqualsIgnoreCase(arena.stringValue[tokens[i]], "or")
            )
        ) {
            continue;
        }

        let j: number = i - 1;

        while (j >= 0 && arena.dataTypes[tokens[j]] === EnumToken.CommentTokenType) {
            j--;
        }

        // the operator follows a condition
        if (
            j >= 0 &&
            (arena.dataTypes[tokens[j]] === EnumToken.EndParensTokenType ||
                arena.dataTypes[tokens[j]] === EnumToken.ParensTokenType ||
                isFunctionType(arena.dataTypes[tokens[j]]))
        ) {
            tokens.splice(i++, 0, arena.createToken(EnumToken.WhitespaceTokenType));
        }

        j = i + 1;

        while (j < tokens.length && arena.dataTypes[tokens[j]] === EnumToken.CommentTokenType) {
            j++;
        }

        // a comment follows the operator: `and/**\/(hover)` is not a function when the comment is removed
        if (j > i + 1 && j < tokens.length && arena.dataTypes[tokens[j]] !== EnumToken.WhitespaceTokenType) {
            tokens.splice(i + 1, 0, arena.createToken(EnumToken.WhitespaceTokenType));
        }
    }

    return tokens;
}

/**
 * parse and validate the prelude of an at-rule that has no parser of its own
 */
export function matchGenericSyntax(
    arena: AstArena,
    stream: Token[],
    options: ParserOptions,
): {
    success: boolean;
    errors: ErrorDescription[];
} {
    const stack: Token[] = [];
    let i: number = 0;
    let success: boolean = true;
    let expectAndOr: boolean = false;
    let expectComma: boolean = false;
    const errors: ErrorDescription[] = [];
    const scopes: Array<Set<EnumToken>> = [new Set()];

    for (; i < stream.length; i++) {
        const token = stream[i];

        if (
            arena.dataTypes[token] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[token] === EnumToken.CommentTokenType
        ) {
            continue;
        }
        if (arena.dataTypes[token] === EnumToken.StartParensTokenType || isFunctionDefType(arena.dataTypes[token])) {
            stack.push(token);
            scopes.push(new Set());

            expectAndOr = false;
            continue;
        }

        if (arena.dataTypes[token] === EnumToken.EndParensTokenType) {
            if (
                stack.length === 0 ||
                (arena.dataTypes[stack[stack.length - 1]] !== EnumToken.StartParensTokenType &&
                    !isFunctionDefType(arena.dataTypes[stack[stack.length - 1]]))
            ) {
                errors.push({
                    action: "drop",
                    message: `unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                    node: token,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                    ],
                });
                success = false;
                break;
            }

            stack.pop();
            scopes.pop();

            continue;
        }

        if (
            arena.dataTypes[token] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("and", arena.resolveString(arena.stringValue[token]))
        ) {
            if (!expectAndOr || scopes.at(-1)?.has(EnumToken.OrTokenType)) {
                errors.push({
                    action: "drop",
                    message: `unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                    node: token,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                    ],
                });
                success = false;
                break;
            }

            arena.dataTypes[token] = EnumToken.AndTokenType;
            scopes.at(-1)!.add(EnumToken.AndTokenType);

            expectComma = false;
            continue;
        }

        if (
            arena.dataTypes[token] === EnumToken.IdenTokenType &&
            equalsIgnoreCase("or", arena.resolveString(arena.stringValue[token]))
        ) {
            if (!expectAndOr || scopes.at(-1)?.has(EnumToken.AndTokenType)) {
                errors.push({
                    action: "drop",
                    message: `unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                    node: token,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                    ],
                });
                success = false;
                break;
            }

            expectComma = false;
            arena.dataTypes[token] = EnumToken.OrTokenType;
            scopes.at(-1)!.add(EnumToken.OrTokenType);

            continue;
        }

        if (arena.dataTypes[token] === EnumToken.CommaTokenType) {
            if (!expectComma) {
                errors.push({
                    action: "drop",
                    message: `unexpected token ${EnumToken[arena.dataTypes[token]]}`,
                    node: token,
                    // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                    location: [
                        options.source!.file,
                        ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                    ],
                });
                success = false;
                break;
            }

            stack.push(token);
            expectComma = false;
            continue;
        }

        expectAndOr = true;
        expectComma = true;

        // inlined: arena.typeOf(stack.at(-1))
        if (stack.length > 0 && arena.dataTypes[stack.at(-1) as number] === EnumToken.CommaTokenType) {
            stack.pop();
        }
    }

    if (stack.length > 0) {
        errors.push({
            action: "drop",
            message: `unexpected token ${EnumToken[arena.dataTypes[stack[stack.length - 1]]]}`,
            node: stack[stack.length - 1],
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(stack[stack.length - 1]))
            location: [
                options.source!.file,
                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(stack[stack.length - 1])),
            ],
        });
        success = false;
    }

    return { success, errors };
}
