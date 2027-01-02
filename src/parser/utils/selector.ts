import type {
    AstKeyframesRule,
    AstNode,
    AstRule,
    Token,
    ErrorDescription,
    ParserOptions,
} from "../../@types/index.d.ts";
import { EnumAstNodeStatus, EnumToken, ParseMode } from "../../ast/types.ts";
import { parseMode } from "../feature-options.ts";
import type { AstArena } from "../../ast/arena.ts";
import { StringBuilder, StringDerived } from "../../ast/strings.ts";
import { renderValue } from "../../printer/render.ts";
import {
    combinators,
    pseudoAliasMap,
    pseudoElements,
    tokensfuncDefMap,
    isFunctionDefType,
} from "../../syntax/constants.ts";
import { isHash, isIdent } from "../../syntax/syntax.ts";
import { getParsedSyntax, getSyntaxConfig, getAtRuleSyntax, isUserDefined, normalizeLanguageTag } from "../../validation/config.ts";
import {
    createValidationContext,
    matchSimpleSelector,
    matchAllSyntaxes,
    matchSelectorSyntax,
    selectorFunctionSyntax,
    trimArray,
} from "../../validation/match.ts";

import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "../../validation/parser/typedef.ts";
import type { ValidationPropertyToken } from "../../validation/parser/types.d.ts";
import { splitTokenList } from "../../validation/utils/list.ts";
import { trimWhiteSpace } from "../parse.ts";
import { isNthFunction, type NthExpression, parseNth } from "./nth.ts";
import { equalsIgnoreCase, lowercase } from "./text.ts";

/**
 * minify the an+b expression of a pseudo class function
 * @param arena
 * @param func
 */
export function minifyNthExpression(arena: AstArena, func: Token): void {
    const tokens: Token[] = arena.tokens(func);
    const nth: NthExpression | null = parseNth(arena, tokens);

    // an integer is kept
    if (nth === null || (nth.keyword === null && nth.a === null)) {
        return;
    }

    const a: number = nth.a ?? 2;
    const b: number = nth.b ?? 0;
    const result: Token[] = [];

    if (nth.keyword === "odd" || (a === 2 && Math.abs(b) === 1)) {
        result.push(arena.createToken(EnumToken.IdenTokenType, "odd"));
    } else if (b < 0) {
        // a single token, like the token of `n-3` and `2n-3`
        result.push(
            Math.abs(a) === 1
                ? arena.createToken(EnumToken.IdenTokenType, (a < 0 ? "-n" : "n") + b)
                : arena.createToken(EnumToken.LiteralTokenType, a + "n" + b),
        );
    } else {
        result.push(
            Math.abs(a) === 1
                ? arena.createToken(EnumToken.IdenTokenType, a < 0 ? "-n" : "n")
                : arena.createToken(EnumToken.DimensionTokenType, a, "n"),
        );

        if (b > 0) {
            result.push(
                arena.createToken(EnumToken.LiteralTokenType, "+"),
                arena.createToken(EnumToken.NumberTokenType, b),
            );
        }
    }

    for (const token of result) {
        arena.copyLocation(token, tokens[0]);
    }

    for (let i = nth.length; i < tokens.length; i++) {
        result.push(tokens[i]);
    }

    arena.setTokenList(func, result);
}

/**
 * split the unicode ranges of a selector: `u+a` is the element `u` followed by the element `a`, not a unicode range
 * @param arena
 * @param tokens
 */
function splitUnicodeRanges(arena: AstArena, tokens: Token[]): void {
    for (let i = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];

        if (arena.dataTypes[token] === EnumToken.UniCodeRange) {
            const text: string = arena.resolveString(arena.stringValue[token]);
            const rest: string = text.slice(2);
            const split: Token[] = [
                arena.createToken(EnumToken.IdenTokenType, text.charAt(0)),
                arena.createToken(EnumToken.Plus, "+"),
                arena.createToken(isIdent(rest) ? EnumToken.IdenTokenType : EnumToken.LiteralTokenType, rest),
            ];

            for (const t of split) {
                arena.copyLocation(t, token);
            }

            tokens.splice(i, 1, ...split);
            i += split.length - 1;
        } else if (arena.firstToken[token] !== 0) {
            // `:is(u+a)`
            const children: Token[] = arena.tokens(token);

            if (
                children.some(
                    (child: Token) =>
                        arena.dataTypes[child] === EnumToken.UniCodeRange || arena.firstToken[child] !== 0,
                )
            ) {
                const length: number = children.length;

                splitUnicodeRanges(arena, children);

                if (children.length !== length) {
                    arena.setTokenList(token, children);
                }
            }
        }
    }
}

/**
 * true if the token is a keyframe selector: `from`, `to` or a percentage between 0 and 100
 * @param arena
 * @param token
 */
function isKeyframeSelectorToken(arena: AstArena, token: Token | undefined): boolean {
    if (token === undefined) {
        return false;
    }

    if (arena.dataTypes[token] === EnumToken.PercentageTokenType) {
        return arena.numericValue[token] >= 0 && arena.numericValue[token] <= 100;
    }

    if (arena.dataTypes[token] !== EnumToken.IdenTokenType) {
        return false;
    }

    const id: number = arena.stringValue[token];
    const length: number = arena.stringLength(id);

    // `from` and `to`, case-insensitive
    return length === 4
        ? (arena.stringCodeAt(id, 0) | 0x20) === 0x66 &&
              (arena.stringCodeAt(id, 1) | 0x20) === 0x72 &&
              (arena.stringCodeAt(id, 2) | 0x20) === 0x6f &&
              (arena.stringCodeAt(id, 3) | 0x20) === 0x6d
        : length === 2 && (arena.stringCodeAt(id, 0) | 0x20) === 0x74 && (arena.stringCodeAt(id, 1) | 0x20) === 0x6f;
}

/**
 * true if the selector of a keyframe is a list of `from`, `to` and percentages between 0 and 100, separated by commas
 * and whitespace: it matches the `keyframe-selectors` syntax
 * @param arena
 * @param tokens
 */
function isSimpleKeyframeSelector(arena: AstArena, tokens: Token[]): boolean {
    // a keyframe selector is expected
    let selector: boolean = true;
    let i: number = 0;

    for (; i < tokens.length; i++) {
        const type: EnumToken = arena.dataTypes[tokens[i]];

        if (type === EnumToken.WhitespaceTokenType) {
            continue;
        }

        if (selector) {
            if (!isKeyframeSelectorToken(arena, tokens[i])) {
                return false;
            }
        } else if (type !== EnumToken.CommaTokenType) {
            return false;
        }

        selector = !selector;
    }

    return !selector;
}

/**
 * parse selector
 * @param arena
 * @param tokens
 * @param context parent node id
 * @param options
 * @param errors
 */

export function parseSelector(
    arena: AstArena,
    tokens: Token[],
    context: AstNode | null,
    options: ParserOptions,
    errors: ErrorDescription[],
): AstRule | AstKeyframesRule {
    const contextType: EnumToken | null = context == null ? null : arena.dataTypes[context];
    // the skip modes (see ParseMode.WHITE_SPACE): the selector is not validated unless `validation: true`, it is not
    // rendered (the caller writes the selector as it is in the source)
    const skip: boolean = (parseMode(options) & ParseMode.WHITE_SPACE) !== 0 && !options.validation;

    splitUnicodeRanges(arena, tokens);

    if (contextType === EnumToken.KeyframesAtRuleNodeType) {
        // `from`, `to` and the percentages are valid: the syntax is not matched
        const result = skip || isSimpleKeyframeSelector(arena, tokens)
            ? { success: true, errors: [] as ErrorDescription[] }
            : matchAllSyntaxes(
                  arena,
                  getParsedSyntax(ValidationSyntaxGroupEnum.Syntaxes, "keyframe-selectors"),
                  createValidationContext(arena, tokens),
                  options,
              );

        // the rule is dropped: the errors are reported
        if (!result.success) {
            for (const error of result.errors) {
                errors.push(error);
            }
        }

        const parts: Token[][] = splitTokenList(arena, tokens);

        for (const part of parts) {
            trimArray(arena, part);

            // the keywords of the keyframe selectors are case-insensitive, rendered in lowercase: `FROM`, `TO`,
            // `ENTRY 10%`
            for (const token of part) {
                if (arena.dataTypes[token] === EnumToken.IdenTokenType) {
                    const id: number = arena.stringValue[token];
                    const lower: number = arena.lowerStringId(id);

                    if (lower !== id) {
                        arena.stringValue[token] = lower;
                        arena.flags[token] &= ~EnumAstNodeStatus.SourceText;
                    }
                }
            }

            if (options.minify) {
                const filtered = part.filter(
                    (token) =>
                        arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                        arena.dataTypes[token] !== EnumToken.CommentTokenType,
                );

                if (filtered.length === 1) {
                    if (
                        arena.dataTypes[filtered[0]] === EnumToken.IdenTokenType &&
                        arena.stringEqualsIgnoreCase(arena.stringValue[filtered[0]], "from")
                    ) {
                        arena.resetToken(filtered[0], EnumToken.PercentageTokenType, 0);
                    } else if (
                        arena.dataTypes[filtered[0]] === EnumToken.PercentageTokenType &&
                        100 === arena.numericValue[filtered[0]]
                    ) {
                        arena.resetToken(filtered[0], EnumToken.IdenTokenType, "to");
                    }

                    part.splice(0, part.length, ...filtered);
                }
            }
        }

        tokens.splice(
            0,
            tokens.length,
            ...parts.reduce((acc, curr) => {
                if (acc.length > 0) {
                    acc.push(arena.createToken(EnumToken.CommaTokenType));
                }

                for (const c of curr) {
                    acc.push(c);
                }

                return acc;
            }, [] as Token[]),
        );

        const node: AstKeyframesRule = arena.createRule(
            EnumToken.KeyframesRuleNodeType,
            [
                ...splitTokenList(arena, trimArray(arena, tokens)).reduce((acc, curr: Token[]) => {
                    acc.add(curr.reduce((acc, curr) => acc + renderValue(arena, curr, { minify: false }), ""));
                    return acc;
                }, new Set<string>()),
            ].join(),
            tokens.length === 0 ? null : tokens,
            // the skip modes do not validate the selector
            skip ? EnumAstNodeStatus.Unvalidated : result.success ? EnumAstNodeStatus.Validated : EnumAstNodeStatus.Invalid,
            result.errors,
        );

        // the source index of the first token: the source id is not looked up
        arena.setTokenLocation(
            node,
            arena.getSourceId(tokens[0]),
            arena.getSpanStart(tokens[0]),
            arena.getSpanEnd(tokens[tokens.length - 1]),
        );
        return node;
    }

    let allowed: boolean = true;
    let parent: AstNode | null = context;
    let nested: boolean = false;

    if (contextType !== EnumToken.StyleSheetNodeType && contextType !== EnumToken.RuleNodeType) {
        allowed = false;

        if (contextType === EnumToken.AtRuleNodeType) {
            // computed once per at-rule name: the name is not concatenated for each selector
            const previousAtRuleArena: AstArena | null = atRuleArena;
            atRuleArena = arena;
            allowed = arena.stringDerived(arena.name[context as AstNode], StringDerived.AtRuleAcceptsRules, atRuleAcceptsRules);
            // the arena is not kept after the parse: the previous arena is restored (a nested call)
            atRuleArena = previousAtRuleArena;

            // the content of an unknown at-rule is not known: its rules are preserved in lenient mode
            // (`@unknown { .a { color: red } }`), the at-rule is rejected otherwise
            if (!allowed && options.lenient !== false && arena.flags[context as AstNode] & EnumAstNodeStatus.Unknown) {
                allowed = true;
            }
        }
    }

    while (parent != null && parent > 0) {
        if (arena.dataTypes[parent] === EnumToken.AtRuleNodeType && "media" === arena.resolveString(arena.name[parent])) {
            parent = arena.parents[parent];
            continue;
        }

        // the rules of a mixin body are nested in the rule the mixin is applied to:
        // '&' represents the rule that contains the '@apply' rule
        nested =
            arena.dataTypes[parent] === EnumToken.RuleNodeType ||
            (arena.dataTypes[parent] === EnumToken.AtRuleNodeType &&
                ("mixin" === arena.resolveString(arena.name[parent]) ||
                    // `@scope (.a) { > .b {} }`: the selectors are relative to the scope
                    "scope" === arena.resolveString(arena.name[parent])));

        if (nested) {
            break;
        }

        parent = arena.parents[parent];
    }

    const all = new Array(tokens.length);
    let write = 0;
    // the first pseudo class or pseudo element that is not known (see isKnownPseudo()): `b:foo`. 0 if none
    let unknownPseudo: Token = 0;
    // the first known pseudo written in a form that is not defined (see pseudoStatus()): `:hover()`. 0 if none
    let invalidPseudo: Token = 0;

    /**
     * record the first unknown pseudo and the first invalid pseudo
     * @param token
     * @param isFunction
     */
    const checkPseudo = (token: Token, isFunction: boolean): void => {
        if (skip || (unknownPseudo !== 0 && invalidPseudo !== 0)) {
            return;
        }

        const status: EnumAstNodeStatus = pseudoStatus(arena, token, isFunction);

        if (status === EnumAstNodeStatus.Unknown) {
            unknownPseudo ||= token;
        } else if (status === EnumAstNodeStatus.Invalid) {
            invalidPseudo ||= token;
        }
    };

    for (let read = 0; read < tokens.length; read++) {
        let token = tokens[read];

        if (arena.dataTypes[token] === EnumToken.ColonTokenType) {
            const next = tokens[read + 1];

            // `:--name`: a custom selector, see `@custom-selector`
            if (
                arena.dataTypes[next] === EnumToken.IdenTokenType ||
                arena.dataTypes[next] === EnumToken.DashedIdenTokenType
            ) {
                arena.dataTypes[token] = EnumToken.PseudoElementTokenType;
                // ":" + name, no string is created
                arena.stringValue[token] = arena.internBuilder(
                    arena.appendString(pseudoBuilder.reset().appendCode(0x3a), pseudoNameId(arena, arena.stringValue[next])),
                );
                arena.spanLocation(token, token, next);

                checkPseudo(token, false);

                all[write++] = token;
                read++;
                continue;
            }

            if (arena.dataTypes[next] === EnumToken.FunctionTokenDefType) {
                // ":" + name, no string is created. `:name()` is a selector function: looked up once per name
                arena.stringValue[token] = arena.internBuilder(
                    arena.appendString(pseudoBuilder.reset().appendCode(0x3a), pseudoNameId(arena, arena.stringValue[next])),
                );
                // the arguments of a pseudo function that has no syntax are not validated: `:foo(1)`
                arena.dataTypes[token] = EnumToken.PseudoClassFunctionTokenDefType;
                arena.spanLocation(token, token, next);

                checkPseudo(token, true);

                all[write++] = token;
                read++;
                continue;
            }
        }

        if (arena.dataTypes[token] === EnumToken.DoubleColonTokenType) {
            const next = tokens[read + 1];

            if (arena.dataTypes[next] === EnumToken.IdenTokenType) {
                const name: number = pseudoNameId(arena, arena.stringValue[next]);

                arena.dataTypes[token] = EnumToken.PseudoClassTokenType;
                // ":" + name for the pseudo elements with a single colon syntax, "::" + name otherwise. no string is
                // created
                pseudoBuilder.reset().appendCode(0x3a);

                if (!isSingleColonPseudoElement(arena, name)) {
                    pseudoBuilder.appendCode(0x3a);
                }

                arena.stringValue[token] = arena.internBuilder(arena.appendString(pseudoBuilder, name));
                arena.spanLocation(token, token, next);

                checkPseudo(token, false);

                all[write++] = token;
                read++;
                continue;
            }

            if (arena.dataTypes[next] === EnumToken.FunctionTokenDefType) {
                // "::" + name, no string is created
                arena.stringValue[token] = arena.internBuilder(
                    arena.appendString(
                        pseudoBuilder.reset().appendCode(0x3a).appendCode(0x3a),
                        pseudoNameId(arena, arena.stringValue[next]),
                    ),
                );
                // the arguments of a pseudo function that has no syntax are not validated: `::foo(1)`
                arena.dataTypes[token] = EnumToken.PseudoClassFunctionTokenDefType;
                arena.spanLocation(token, token, next);

                checkPseudo(token, true);

                all[write++] = token;
                read++;
                continue;
            }
        }

        // an id selector is a hash that is an identifier: `#0af` and `#1abc` are not id selectors
        if (arena.dataTypes[token] === EnumToken.ColorTokenType || arena.dataTypes[token] === EnumToken.HashTokenType) {
            if (isHash(arena.resolveString(arena.stringValue[token]))) {
                arena.dataTypes[token] = EnumToken.HashTokenType;
                all[write++] = token;
                continue;
            }

            const error: ErrorDescription = {
                action: "drop",
                message: "invalid hash id",
                node: token,
                // inlined: options.source!.getSourceLocation(arena.getSpanStart(token))
                location: [
                    options.source!.file,
                    ...options.source!.lineStarts.getOffsets(arena.getSpanStart(token)),
                ],
            };

            errors.push(error);

            const node: AstRule = arena.createRule(
                EnumToken.RuleNodeType,
                renderSelector(arena, tokens),
                tokens,
                EnumAstNodeStatus.Invalid,
                [error],
            );

            // the source index of the first token: the source id is not looked up
            arena.setTokenLocation(
                node,
                arena.getSourceId(tokens[0]),
                arena.getSpanStart(tokens[0]),
                arena.getSpanEnd(tokens[tokens.length - 1]),
            );
            return node;
        }

        all[write++] = token;
    }

    if (write !== tokens.length) {
        for (let index = 0; index < write; index++) {
            tokens[index] = all[index];
        }

        tokens.length = write;
    }

    // a selector made of simple selectors is valid, it has no attribute selector and no function
    const simple: boolean = matchSimpleSelector(arena, tokens);
    const selectorErrors: ErrorDescription[] = [];
    const result =
        simple || skip ? simpleSelectorMatch : matchSelectorSyntax(arena, tokens, selectorErrors, options, nested);

    // the rule is dropped: the errors are reported
    if (!result.success) {
        for (const error of result.errors) {
            errors.push(error);
        }
    }

    trimArray(arena, tokens);

    if (result.success && !simple) {
        nestSelectorTokens(arena, tokens);
    }

    let state: EnumAstNodeStatus = !allowed
        ? EnumAstNodeStatus.Disallowed
        : skip
          ? // the skip modes do not validate the selector
            EnumAstNodeStatus.Unvalidated
          : result.success
            ? EnumAstNodeStatus.Validated
            : EnumAstNodeStatus.Invalid;
    let nodeErrors: ErrorDescription[] = result.success ? [] : result.errors;

    // a known pseudo written in a form that is not defined is invalid: `:hover()`, `:-webkit-any-link()`, `:not`. the
    // rule is always dropped
    if (invalidPseudo !== 0 && state === EnumAstNodeStatus.Validated) {
        const name: string = arena.resolveString(arena.stringValue[invalidPseudo]);
        const error: ErrorDescription = {
            action: "drop",
            message:
                arena.dataTypes[invalidPseudo] === EnumToken.PseudoClassFunctionTokenDefType ||
                arena.dataTypes[invalidPseudo] === EnumToken.PseudoClassFuncTokenType
                    ? `unexpected arguments: ${name} is not a pseudo function`
                    : `missing arguments: ${name}() is a pseudo function`,
            node: invalidPseudo,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(invalidPseudo))
            location: [
                options.source!.file,
                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(invalidPseudo)),
            ],
        };

        state = EnumAstNodeStatus.Invalid;
        nodeErrors = [error];
        errors.push(error);
    }

    // a selector that contains an unknown pseudo class or pseudo element is preserved in lenient mode, the rule is
    // rejected otherwise (`lenient: false`), whatever the value of `validation`. a malformed selector is always dropped
    if (unknownPseudo !== 0 && state === EnumAstNodeStatus.Validated) {
        const error: ErrorDescription = {
            action: options.lenient === false ? "drop" : "ignore",
            message: arena.resolveString(arena.stringValue[unknownPseudo]).startsWith("::")
                ? "unknown pseudo-element"
                : "unknown pseudo-class",
            node: unknownPseudo,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(unknownPseudo))
            location: [
                options.source!.file,
                ...options.source!.lineStarts.getOffsets(arena.getSpanStart(unknownPseudo)),
            ],
        };

        state = EnumAstNodeStatus.Unknown;
        nodeErrors = [error];

        if (options.lenient === false) {
            errors.push(error);
        }
    }

    const node: AstRule = arena.createRule(
        EnumToken.RuleNodeType,
        skip ? 0 : simple ? renderSimpleSelector(arena, tokens) : renderSelector(arena, tokens),
        tokens,
        state,
        nodeErrors,
    );

    // the source index of the first token: the source id is not looked up
    arena.setTokenLocation(
        node,
        arena.getSourceId(tokens[0]),
        arena.getSpanStart(tokens[0]),
        arena.getSpanEnd(tokens[tokens.length - 1]),
    );
    return node;
}

/**
 * the functions and the attributes of a valid selector contain their tokens
 * @param arena
 * @param tokens
 */
function nestSelectorTokens(arena: AstArena, tokens: Token[]): void {
    const stack: Token[] = [];
    let index: number;

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        switch (arena.dataTypes[token]) {
            case EnumToken.AttrStartTokenType:
                stack.push(token);
                break;
            case EnumToken.AttrEndTokenType:
                // inlined: arena.typeOf(stack.at(-1))
                if (arena.dataTypes[stack.at(-1) as number] === EnumToken.AttrStartTokenType) {
                    const attr: Token = stack[stack.length - 1];

                    index = tokens.indexOf(attr);
                    arena.spanLocation(attr, attr, token);
                    tokens.splice(i, 1);
                    arena.dataTypes[attr] = EnumToken.AttrTokenType;
                    arena.stringValue[attr] = 0;
                    arena.setTokenList(attr, tokens.splice(index + 1, i - index - 1));

                    i = index;
                    stack.pop();
                }

                break;

            case EnumToken.PseudoClassFunctionTokenDefType:
                // the arguments of a pseudo function that has no syntax are not validated, they are kept as they
                // are: `:foo(a(b) c)`
                if (selectorFunctionSyntax(arena, token) == null) {
                    let depth: number = 1;
                    let end: number = i;

                    while (depth > 0 && ++end < tokens.length) {
                        if (
                            isFunctionDefType(arena.dataTypes[tokens[end]]) ||
                            arena.dataTypes[tokens[end]] === EnumToken.StartParensTokenType
                        ) {
                            depth++;
                        } else if (arena.dataTypes[tokens[end]] === EnumToken.EndParensTokenType) {
                            depth--;
                        }
                    }

                    // the parentheses are balanced, see matchSelectorSyntax()
                    if (depth === 0) {
                        arena.spanLocation(token, token, tokens[end]);
                        tokens.splice(end, 1);
                        arena.dataTypes[token] = tokensfuncDefMap.get(arena.dataTypes[token]) as EnumToken;
                        arena.setTokenList(token, trimArray(arena, tokens.splice(i + 1, end - i - 1)));
                    }

                    break;
                }

                stack.push(token);

                break;

            case EnumToken.EndParensTokenType:
                // inlined: arena.typeOf(stack.at(-1))
                if (arena.dataTypes[stack.at(-1) as number] === EnumToken.PseudoClassFunctionTokenDefType) {
                    const func: Token = stack[stack.length - 1];
                    index = tokens.indexOf(func);
                    arena.spanLocation(func, func, token);
                    tokens.splice(i, 1);

                    if (isFunctionDefType(arena.dataTypes[func])) {
                        arena.dataTypes[func] = tokensfuncDefMap.get(arena.dataTypes[func]) as EnumToken;
                        arena.setTokenList(func, trimArray(arena, tokens.splice(index + 1, i - index - 1)));
                    }

                    // parse an+b. the sign of the offset is not a token, `n+3` is `n` and `3`: the expression is
                    // also needed when the ast is not minified
                    // an+b produces an ident such as 'n-0', a literal such as '+2n-0' or a list of tokens such as[2n\s?[+-]\s?3]
                    if (isNthFunction(arena.resolveString(arena.stringValue[func]))) {
                        minifyNthExpression(arena, func);
                    }

                    // the case of the languages is the case of the configuration, the duplicates are removed:
                    // `:lang(en, fr, EN)` is `:lang(en, fr)`
                    if (arena.stringEqualsIgnoreCase(arena.stringValue[func], ":lang")) {
                        normalizeLanguages(arena, func);
                    }

                    i = index;
                    stack.pop();
                }

                break;
        }
    }
}

/**
 * normalize the language ranges of `:lang()`: the language takes the case of the configuration (`EN-US` is `en-US`,
 * see {@link normalizeLanguageTag}), the duplicates are removed with the comma that precedes them. the language ranges
 * are compared ignoring the ascii case: `:lang(en, fr, EN)` is `:lang(en, fr)`
 * @param arena
 * @param func the `:lang()` token
 */
function normalizeLanguages(arena: AstArena, func: Token): void {
    const tokens: Token[] = arena.tokens(func);
    const seen: string[] = [];
    const kept: Token[] = [];
    let dropped: boolean = false;

    for (let i = 0; i < tokens.length; i++) {
        const token: Token = tokens[i];

        if (arena.dataTypes[token] === EnumToken.IdenTokenType) {
            const value: string = arena.resolveString(arena.stringValue[token]);
            const tag: string | null = normalizeLanguageTag(value);

            // the setter: the language is rendered from its value in the skip modes, see EnumAstNodeStatus.SourceText
            if (tag != null && tag !== value) {
                arena.setValue(token, arena.internString(tag));
            }

            const name: string = value.toLowerCase();

            if (seen.includes(name)) {
                // the comma and the whitespace that precede the duplicate
                while (
                    kept.length > 0 &&
                    (arena.dataTypes[kept[kept.length - 1]] === EnumToken.WhitespaceTokenType ||
                        arena.dataTypes[kept[kept.length - 1]] === EnumToken.CommaTokenType)
                ) {
                    kept.pop();
                }

                dropped = true;
                continue;
            }

            seen.push(name);
        }

        kept.push(token);
    }

    if (dropped) {
        arena.setTokenList(func, kept);
    }
}

/**
 * validate a selector of the prelude of `@scope`: `@scope (.a:not(.b)) to (:scope > .c)`. the tokens are replaced by
 * the tokens of the selector
 * @param arena
 * @param tokens the tokens between the parentheses
 * @param options
 * @param errors
 */
export function parseScopeSelector(
    arena: AstArena,
    tokens: Token[],
    options: ParserOptions,
    errors: ErrorDescription[],
): boolean {
    let write: number = 0;
    let success: boolean = true;

    const error = (action: ErrorDescription["action"], message: string, node: Token): void => {
        errors.push({
            action,
            message,
            node,
            // inlined: options.source!.getSourceLocation(arena.getSpanStart(node))
            location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(node))],
        });
    };

    for (let read = 0; read < tokens.length; read++) {
        const token: Token = tokens[read];
        const type: EnumToken = arena.dataTypes[token];

        tokens[write++] = token;

        if (type === EnumToken.ColorTokenType || type === EnumToken.HashTokenType) {
            // an id selector is a hash that is an identifier, see parseSelector()
            if (!isHash(arena.resolveString(arena.stringValue[token]))) {
                error("drop", "invalid hash id", token);
                return false;
            }

            arena.dataTypes[token] = EnumToken.HashTokenType;
            continue;
        }

        if (type !== EnumToken.ColonTokenType && type !== EnumToken.DoubleColonTokenType) {
            continue;
        }

        const next: Token | undefined = tokens[read + 1];
        const nextType: EnumToken | undefined = next === undefined ? undefined : arena.dataTypes[next];
        const isFunction: boolean = nextType === EnumToken.FunctionTokenDefType;

        // the name of the pseudo class is missing: the selector does not match, see below
        if (!isFunction && nextType !== EnumToken.IdenTokenType && nextType !== EnumToken.DashedIdenTokenType) {
            continue;
        }

        const nameId: number = pseudoNameId(arena, arena.stringValue[next!]);
        const single: boolean =
            type === EnumToken.ColonTokenType || (!isFunction && isSingleColonPseudoElement(arena, nameId));

        arena.stringValue[token] = arena.internString((single ? ":" : "::") + arena.resolveString(nameId));
        arena.dataTypes[token] = isFunction
            ? EnumToken.PseudoClassFunctionTokenDefType
            : type === EnumToken.ColonTokenType
              ? EnumToken.PseudoElementTokenType
              : EnumToken.PseudoClassTokenType;
        arena.spanLocation(token, token, next!);
        read++;

        const status: EnumAstNodeStatus = pseudoStatus(arena, token, isFunction);
        const name: string = arena.resolveString(arena.stringValue[token]);

        if (status === EnumAstNodeStatus.Invalid) {
            success = false;
            error(
                "drop",
                isFunction
                    ? `unexpected arguments: ${name} is not a pseudo function`
                    : `missing arguments: ${name}() is a pseudo function`,
                token,
            );
        } else if (status === EnumAstNodeStatus.Unknown && options.lenient === false) {
            success = false;
            error("drop", name.startsWith("::") ? "unknown pseudo-element" : "unknown pseudo-class", token);
        }
    }

    tokens.length = write;

    if (!success) {
        return false;
    }

    const result = matchSelectorSyntax(arena, tokens, errors, options, true);

    if (!result.success) {
        for (const error of result.errors) {
            errors.push(error);
        }

        return false;
    }

    trimArray(arena, tokens);
    nestSelectorTokens(arena, tokens);
    return true;
}

/**
 * result of the validation of a simple selector, see {@link matchSimpleSelector}
 */
const simpleSelectorMatch: { success: boolean; errors: ErrorDescription[] } = Object.freeze({
    success: true,
    errors: Object.freeze([]) as unknown as ErrorDescription[],
});

// options of the rendering of the selector tokens
/**
 * the render options of the selectors in the errors
 */
const selectorRenderOptions: ParserOptions = { minify: false };

/**
 * builder of the pseudo classes and pseudo elements
 */
const pseudoBuilder: StringBuilder = new StringBuilder();

/**
 * the arena of the at-rule names read by {@link atRuleAcceptsRules}: the function passed to the string table is not a
 * closure
 */
let atRuleArena: AstArena | null = null;

/**
 * true if the rules are allowed in the block of an at-rule, by name (see {@link StringDerived.AtRuleAcceptsRules})
 * @param id the at-rule name
 */
function atRuleAcceptsRules(id: number): boolean {
    const syntaxRule = getAtRuleSyntax(atRuleArena as AstArena, id);

    if (syntaxRule?.acceptAnyRule) {
        return true;
    }

    const rules = syntaxRule?.getBlockRules?.();

    if (rules != null) {
        for (const rule of rules) {
            if (
                ValidationTokenEnum.PropertyType === rule.typ &&
                ("block-contents" === (rule as ValidationPropertyToken).val ||
                    "rule-list" === (rule as ValidationPropertyToken).val)
            ) {
                return true;
            }
        }
    }

    return false;
}

/**
 * id of the canonical spelling of a pseudo-class or a pseudo-element name, without the colons: the names are
 * case-insensitive and the known names are in lowercase, `HOVER` is `hover`. a custom name (`--Name`) keeps its case
 * @param arena
 * @param id string id of the name
 */
export function pseudoNameId(arena: AstArena, id: number): number {
    return arena.stringCodeAt(id, 0) === 0x2d && arena.stringCodeAt(id, 1) === 0x2d ? id : arena.lowerStringId(id);
}

/**
 * true if ":" + the string is a pseudo element with a single colon syntax (`:before`). the string is not created
 * @param arena
 * @param id
 */
function isSingleColonPseudoElement(arena: AstArena, id: number): boolean {
    const length: number = arena.stringLength(id);

    for (let i: number = 0; i < pseudoElements.length; i++) {
        const pseudo: string = pseudoElements[i];

        if (pseudo.length === length + 1 && pseudo.charCodeAt(0) === 0x3a) {
            let k: number = 0;

            while (k < length && arena.stringCodeAt(id, k) === pseudo.charCodeAt(k + 1)) {
                k++;
            }

            if (k === length) {
                return true;
            }
        }
    }

    return false;
}

/**
 * the pseudo is known as a pseudo class or a pseudo element: `:hover`, see {@link knownPseudo}
 */
const KNOWN_PSEUDO: number = 1;

/**
 * the pseudo is known as a pseudo function: `:not()`, see {@link knownPseudo}
 */
const KNOWN_PSEUDO_FUNCTION: number = 2;

/**
 * true if a pseudo class or a pseudo element is known, ignoring the case: it is defined by the syntaxes
 * ({@link ValidationSyntaxGroupEnum.Selectors}), it is a vendor prefixed alias of a standard pseudo
 * ({@link pseudoAliasMap}: `::-webkit-input-placeholder`), or its name without the vendor prefix is defined
 * (`::-moz-selection` is `::selection`). an unknown pseudo is preserved in lenient mode (`lenient: true`), the rule
 * that contains it is rejected otherwise
 * @param name the pseudo, with its colons: `:hover`, `::before`, `:not()` for a pseudo function
 */
export function isKnownPseudo(name: string): boolean {
    const key: string = lowercase(name);
    const selectors = getSyntaxConfig().selectors as Record<string, unknown>;

    if (selectors[key] != null || key in pseudoAliasMap || isUserDefined(ValidationSyntaxGroupEnum.Selectors, key)) {
        return true;
    }

    // the vendor prefixed pseudo of a known pseudo: `::-moz-selection`
    const matches: RegExpMatchArray | null = key.match(/^(::?)-[a-z]+-(.+)$/);

    return matches != null && selectors[matches[1] + matches[2]] != null;
}

/**
 * the arena of the pseudo names read by {@link computeKnownPseudo}: the function passed to the string table is not a
 * closure
 */
let pseudoArena: AstArena | null = null;

/**
 * the known forms of a pseudo name (`:name`), see {@link KNOWN_PSEUDO} and {@link KNOWN_PSEUDO_FUNCTION}
 * @param id the pseudo name, with its colons
 */
function computeKnownPseudo(id: number): number {
    const name: string = (pseudoArena as AstArena).resolveString(id);

    return (isKnownPseudo(name) ? KNOWN_PSEUDO : 0) | (isKnownPseudo(name + "()") ? KNOWN_PSEUDO_FUNCTION : 0);
}

/**
 * the status of a pseudo class, a pseudo element or a pseudo function (see {@link isKnownPseudo}), computed once per
 * name:
 * - {@link EnumAstNodeStatus.Validated}: the pseudo is known in the form it is written
 * - {@link EnumAstNodeStatus.Invalid}: the pseudo is known in the other form only, with or without arguments: `:hover()`,
 *   `:not`. the rule is always dropped
 * - {@link EnumAstNodeStatus.Unknown}: the pseudo is not known. the rule is preserved in lenient mode
 * @param arena
 * @param token the pseudo token, its string is the name with its colons: `:hover`, `::before`, `:not`
 * @param isFunction the token is a pseudo function: `:not()`
 */
function pseudoStatus(arena: AstArena, token: Token, isFunction: boolean): EnumAstNodeStatus {
    const previousPseudoArena: AstArena | null = pseudoArena;
    pseudoArena = arena;

    const known: number = arena.stringDerived(arena.stringValue[token], StringDerived.KnownPseudo, computeKnownPseudo);

    // the arena is not kept after the parse: the previous arena is restored (a nested call)
    pseudoArena = previousPseudoArena;

    if (known & (isFunction ? KNOWN_PSEUDO_FUNCTION : KNOWN_PSEUDO)) {
        return EnumAstNodeStatus.Validated;
    }

    return known === 0 ? EnumAstNodeStatus.Unknown : EnumAstNodeStatus.Invalid;
}

/**
 * builder of the rendered tokens of the current selector
 */
const partBuilder: StringBuilder = new StringBuilder();

/**
 * builder of the selector of a rule
 */
const selectorBuilder: StringBuilder = new StringBuilder();

/**
 * offsets of the rendered tokens of the current selector in {@link partBuilder}: start and end of each token
 */
let partOffsets: Int32Array = new Int32Array(64);

/**
 * offsets of the distinct selectors in {@link selectorBuilder}: start and end of each selector
 */
let selectorOffsets: Int32Array = new Int32Array(16);

/**
 * true if the string of a token is a combinator. the string is not created
 * @param arena
 * @param token
 */
function isCombinatorString(arena: AstArena, token: Token | undefined): boolean {
    if (token === undefined) {
        return false;
    }

    const id: number = arena.stringValue[token];
    const length: number = arena.stringLength(id);

    if (length === 0 || length > 2) {
        return false;
    }

    for (let i: number = 0; i < combinators.length; i++) {
        if (arena.stringEquals(id, combinators[i])) {
            return true;
        }
    }

    return false;
}

/**
 * append the rendering of a selector token to the builder. the strings of the tokens are copied, no string is created:
 * the tokens that are rendered as their string value, the symbols. the other tokens are rendered with renderValue()
 * @param arena
 * @param token
 * @param builder
 */
function appendSelectorToken(arena: AstArena, token: Token, builder: StringBuilder): void {
    if (arena.firstToken[token] === 0 && arena.firstChild[token] === 0) {
        switch (arena.dataTypes[token]) {
            case EnumToken.HashTokenType:
            case EnumToken.IdenTokenType:
            case EnumToken.LiteralTokenType:
            case EnumToken.DashedIdenTokenType:
            case EnumToken.ClassSelectorTokenType:
            case EnumToken.PseudoClassTokenType:
                arena.appendString(builder, arena.stringValue[token]);
                return;

            case EnumToken.WhitespaceTokenType:
            case EnumToken.DescendantCombinatorTokenType:
                builder.appendCode(0x20);
                return;

            case EnumToken.CommaTokenType:
                builder.appendCode(0x2c);
                return;

            case EnumToken.Star:
            case EnumToken.UniversalSelectorTokenType:
                builder.appendCode(0x2a);
                return;

            case EnumToken.NestingSelectorTokenType:
                builder.appendCode(0x26);
                return;

            case EnumToken.GtTokenType:
            case EnumToken.ChildCombinatorTokenType:
                builder.appendCode(0x3e);
                return;

            case EnumToken.Plus:
            case EnumToken.NextSiblingCombinatorTokenType:
                builder.appendCode(0x2b);
                return;

            case EnumToken.Tilda:
            case EnumToken.SubsequentSiblingCombinatorTokenType:
                builder.appendCode(0x7e);
                return;
        }
    }

    builder.appendString(renderValue(arena, token, selectorRenderOptions));
}

/**
 * true if two ranges of code units are equal
 * @param codes
 * @param start1
 * @param end1
 * @param start2
 * @param end2
 */
function equalCodes(codes: Uint16Array, start1: number, end1: number, start2: number, end2: number): boolean {
    if (end1 - start1 !== end2 - start2) {
        return false;
    }

    for (let i: number = 0; i < end1 - start1; i++) {
        if (codes[start1 + i] !== codes[start2 + i]) {
            return false;
        }
    }

    return true;
}

/**
 * true if a rendered token of the current selector is a single code unit
 * @param index token index
 * @param count number of tokens
 * @param code
 */
function isPartCode(index: number, count: number, code: number): boolean {
    if (index < 0 || index >= count) {
        return false;
    }

    const start: number = partOffsets[index * 2];

    return partOffsets[index * 2 + 1] - start === 1 && partBuilder.codes[start] === code;
}

/**
 * true if the rendered token is a simple selector that is not a type selector: a class (`.a`), an id (`#a`), an
 * attribute (`[a]`), a pseudo-class (`:hover`) or a pseudo-element (`::before`)
 * @param index index of the rendered token
 * @param count number of rendered tokens
 */
function isSubclassPart(index: number, count: number): boolean {
    if (index < 0 || index >= count || partOffsets[index * 2 + 1] === partOffsets[index * 2]) {
        return false;
    }

    const code: number = partBuilder.codes[partOffsets[index * 2]];

    // '.', '#', ':', '['
    return code === 0x2e || code === 0x23 || code === 0x3a || code === 0x5b;
}

/**
 * true if the rendered token is a type selector other than `html`: `span`, `svg|circle`
 * @param index index of the rendered token
 * @param count number of rendered tokens
 */
function isTypePart(index: number, count: number): boolean {
    if (index < 0 || index >= count) {
        return false;
    }

    const start: number = partOffsets[index * 2];
    const end: number = partOffsets[index * 2 + 1];
    const code: number = partBuilder.codes[start];

    // a namespace prefix: `ns|span`
    if (isPartCode(index + 1, count, 0x7c)) {
        return false;
    }

    if (!((code >= 0x61 && code <= 0x7a) || (code >= 0x41 && code <= 0x5a) || code === 0x5f || code >= 0x80)) {
        return false;
    }

    // `html`, case-insensitive
    return !(
        end - start === 4 &&
        (partBuilder.codes[start] | 0x20) === 0x68 &&
        (partBuilder.codes[start + 1] | 0x20) === 0x74 &&
        (partBuilder.codes[start + 2] | 0x20) === 0x6d &&
        (partBuilder.codes[start + 3] | 0x20) === 0x6c
    );
}

/**
 * add the current selector (the rendered tokens in {@link partBuilder}) to the selectors of the rule when it is not
 * already present. a universal selector is removed before a compound selector
 * @param count number of rendered tokens
 * @param selectors number of selectors
 * @returns the number of selectors
 */
function addSelectorCodes(count: number, selectors: number): number {
    // `*` is removed when it is followed by another simple selector of the same compound selector:
    // `*.a` -> `.a`, `*:hover` -> `:hover`, `*[a]` -> `[a]`, `*::before` -> `::before`.
    // it is kept when it is the only simple selector of the compound selector: it is followed by a combinator
    // (`.a * .b`, `.a *+.b`) or it ends the selector. it is kept in a namespace selector: `*|*`, `ns|*.a`
    for (let i: number = 0; i + 1 < count; i++) {
        if (isPartCode(i, count, 0x2a) && !isPartCode(i - 1, count, 0x7c) && isSubclassPart(i + 1, count)) {
            partOffsets.copyWithin(i * 2, (i + 1) * 2, count * 2);
            count--;
        }
    }

    // a leading `* ` is removed before a type selector: `* span` -> `span`. every element but the root element has a
    // parent element, the root element is `html`. it is kept before the other selectors: `* .dark` does not match
    // `html.dark`
    if (count > 2 && isPartCode(0, count, 0x2a) && isPartCode(1, count, 0x20) && isTypePart(2, count)) {
        partOffsets.copyWithin(0, 4, count * 2);
        count -= 2;
    }

    // the selector: the rendered tokens, at the end of the selector builder
    const start: number = selectorBuilder.length + (selectors > 0 ? 1 : 0);

    if (selectors > 0) {
        selectorBuilder.appendCode(0x2c);
    }

    for (let i: number = 0; i < count; i++) {
        const tokenStart: number = partOffsets[i * 2];
        const tokenEnd: number = partOffsets[i * 2 + 1];

        for (let k: number = tokenStart; k < tokenEnd; k++) {
            selectorBuilder.appendCode(partBuilder.codes[k]);
        }
    }

    const end: number = selectorBuilder.length;

    // distinct selectors
    for (let k: number = 0; k < selectors; k++) {
        if (equalCodes(selectorBuilder.codes, selectorOffsets[k * 2], selectorOffsets[k * 2 + 1], start, end)) {
            selectorBuilder.length = selectors > 0 ? start - 1 : start;
            return selectors;
        }
    }

    if ((selectors + 1) * 2 > selectorOffsets.length) {
        const offsets: Int32Array = new Int32Array(selectorOffsets.length * 2);

        offsets.set(selectorOffsets);
        selectorOffsets = offsets;
    }

    selectorOffsets[selectors * 2] = start;
    selectorOffsets[selectors * 2 + 1] = end;

    return selectors + 1;
}

/**
 * selector of a rule made of simple selectors (see {@link matchSimpleSelector}), without the leading and the trailing
 * whitespace: the string of a single token is used as is, a compound or a complex selector is built without
 * {@link renderSelector}. a selector list is rendered with {@link renderSelector}: the duplicate selectors are removed
 * @param arena
 * @param tokens
 * @returns the interned string id of the selector
 */
function renderSimpleSelector(arena: AstArena, tokens: Token[]): number {
    if (tokens.length === 1) {
        const type: EnumToken = arena.dataTypes[tokens[0]];

        // rendered as their string by appendSelectorToken()
        if (type !== EnumToken.PseudoElementTokenType) {
            return arena.stringValue[tokens[0]];
        }
    }

    selectorBuilder.reset();

    for (let index = 0; index < tokens.length; index++) {
        if (arena.dataTypes[tokens[index]] === EnumToken.CommaTokenType) {
            return renderSelector(arena, tokens);
        }

        appendSelectorToken(arena, tokens[index], selectorBuilder);
    }

    return arena.internBuilder(selectorBuilder);
}

/**
 * true if the whitespace next to the token is not a descendant combinator: the token is a combinator, a comma, or
 * undefined, the start or the end of the selector
 * @param arena
 * @param token
 */
function isSelectorBoundary(arena: AstArena, token: Token | undefined): boolean {
    return (
        token === undefined ||
        arena.dataTypes[token] === EnumToken.CommaTokenType ||
        trimWhiteSpace.includes(arena.dataTypes[token]) ||
        isCombinatorString(arena, token)
    );
}

/**
 * selector of a rule: the distinct comma separated selectors, the whitespace around the combinators is removed.
 * a universal selector is removed before a compound selector. the selector is built from the code units of the
 * tokens and interned: no string is created
 * @param arena
 * @param tokens
 * @returns the interned string id of the selector
 */
function renderSelector(arena: AstArena, tokens: Token[]): number {
    // number of rendered tokens of the current selector, number of distinct selectors
    let count: number = 0;
    let selectors: number = 0;

    partBuilder.reset();
    selectorBuilder.reset();

    for (let index = 0; index < tokens.length; index++) {
        const curr: Token = tokens[index];
        const type: EnumToken = arena.dataTypes[curr];

        if (type === EnumToken.WhitespaceTokenType) {
            // the comments are not significant: `.a /*x*/ .b` is `.a .b`, `.a /*x*/ > .b` is `.a>.b`
            let previous: number = index - 1;
            let next: number = index + 1;

            while (arena.dataTypes[tokens[previous]] === EnumToken.CommentTokenType) {
                previous--;
            }

            while (
                arena.dataTypes[tokens[next]] === EnumToken.CommentTokenType ||
                arena.dataTypes[tokens[next]] === EnumToken.WhitespaceTokenType
            ) {
                next++;
            }

            if (
                isSelectorBoundary(arena, tokens[previous]) ||
                isSelectorBoundary(arena, tokens[next]) ||
                // the whitespace that precedes the comment is the combinator
                arena.dataTypes[tokens[previous]] === EnumToken.WhitespaceTokenType
            ) {
                continue;
            }
        }

        if (type === EnumToken.CommaTokenType) {
            selectors = addSelectorCodes(count, selectors);
            count = 0;
            partBuilder.reset();
            continue;
        }

        const start: number = partBuilder.length;

        appendSelectorToken(arena, curr, partBuilder);

        // a token rendered as `,`
        if (partBuilder.length - start === 1 && partBuilder.codes[start] === 0x2c) {
            partBuilder.length = start;
            selectors = addSelectorCodes(count, selectors);
            count = 0;
            partBuilder.reset();
            continue;
        }

        if ((count + 1) * 2 > partOffsets.length) {
            const offsets: Int32Array = new Int32Array(partOffsets.length * 2);

            offsets.set(partOffsets);
            partOffsets = offsets;
        }

        partOffsets[count * 2] = start;
        partOffsets[count * 2 + 1] = partBuilder.length;
        count++;
    }

    addSelectorCodes(count, selectors);

    return arena.internBuilder(selectorBuilder);
}

