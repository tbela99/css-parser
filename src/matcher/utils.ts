// the functions shared by the syntax matcher: the parsed syntaxes, the options and the match of tokens

import type { ParserOptions, Token } from "../@types/index.d.ts";
import type { ValidationTraceEntry } from "../@types/validation.d.ts";
import { AstArena } from "../ast/arena.ts";
import { EnumToken, Features } from "../ast/types.ts";
import { parseTextStatements, type ParsedTextStatements } from "../parser/parse.ts";
import { SourceFile } from "../parser/source.ts";
import { lowercase } from "../parser/utils/text.ts";
import { compiledMatcher, traceValid } from "../validation/compiled/runtime.ts";
import { resolveTrace } from "../validation/trace.ts";
import type { ValidationTrace } from "../validation/trace.ts";
import { createValidationContext, matchAllSyntaxes } from "../validation/match.ts";
import { hasSyntax, isDefined } from "../validation/config.ts";
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from "../validation/parser/typedef.ts";
import { parseSyntax } from "../validation/parser/parse.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import type { ValidationMatch } from "../validation/types.d.ts";
import { parsedSyntaxes } from "./type.ts";
import type { MatchResult } from "./type.ts";

/**
 * the parsed tokens of a syntax, cached
 * @param syntax
 */
export function syntaxTokens(syntax: string): ValidationToken[] {
    let tokens: ValidationToken[] | undefined = parsedSyntaxes.get(syntax);

    if (tokens === undefined) {
        tokens = parseSyntax(syntax);
        checkReferences(tokens);
        parsedSyntaxes.set(syntax, tokens);
    }

    return tokens;
}

/**
 * throw when a syntax references a type or a declaration that is not defined: `<width>` is not a type, `<'widht'>` is
 * not a declaration. the user syntaxes are defined, see `addUserSyntax()`
 * @param tokens the parsed syntax
 * @throws TypeError
 */
function checkReferences(tokens: unknown[]): void {
    for (const token of tokens) {
        if (Array.isArray(token)) {
            checkReferences(token);
            continue;
        }

        if (token == null || typeof token !== "object") {
            continue;
        }

        const { typ, val } = token as { typ?: ValidationTokenEnum; val?: unknown };

        if (typ === ValidationTokenEnum.PropertyType && typeof val === "string") {
            if (!hasSyntax(val)) {
                throw new TypeError(`unknown type: <${val}>`);
            }
        } else if (typ === ValidationTokenEnum.DeclarationType && typeof val === "string") {
            if (!isDefined(ValidationSyntaxGroupEnum.Declarations, val)) {
                throw new TypeError(`unknown declaration: <'${val}'>`);
            }
        }

        // the children, the operands of the combinators, ...
        for (const value of Object.values(token)) {
            if (value != null && typeof value === "object") {
                checkReferences(Array.isArray(value) ? value : [value]);
            }
        }
    }
}

/**
 * the compiled definition of a syntax that is a single declaration, type or function (`<'border'>`, `<color>`,
 * `<rgb()>`), null for another syntax
 * @param syntax
 */
export function definitionKey(syntax: string): string | null {
    const declaration: RegExpMatchArray | null = syntax.match(/^\s*<'([\w-]+)'>\s*$/);

    if (declaration !== null) {
        return "declarations/" + lowercase(declaration[1]);
    }

    const type: RegExpMatchArray | null = syntax.match(/^\s*<([\w-]+(?:\(\))?)>\s*$/);

    if (type === null) {
        return null;
    }

    for (const group of ["syntaxes/", "types/"]) {
        if (compiledMatcher(group + type[1]) !== null) {
            return group + type[1];
        }
    }

    return null;
}

/**
 * the source file of the tokens of an arena: the errors are located in it
 * @param arena
 * @param id
 */
export function sourceOf(arena: AstArena, id: number): SourceFile {
    return arena.sourceFiles.get(arena.getSource(id)) ?? new SourceFile("", [], null);
}

/**
 * the options of the validation
 * @param source
 * @param trace capture the trace of the match, see {@link Features.TRACE_VALIDATION}
 */
export function validationOptions(source: SourceFile, trace: boolean): ParserOptions {
    return {
        validation: true,
        lenient: true,
        source,
        features: trace ? Features.DEFAULT | Features.TRACE_VALIDATION : Features.DEFAULT,
        traceValidation: trace,
    } as ParserOptions;
}

/**
 * parse and validate css text in a new arena with the sub-parsers, not the parser (see {@link parseTextStatements}):
 * no minification, no merge of rules, no feature, no visitor. the invalid nodes are kept: they are in the result with
 * their errors
 * @param css
 * @param trace capture the validation trace, see {@link Features.TRACE_VALIDATION}
 * @param strict reject the malformed input, see {@link ParserOptions.strict}
 */
export function parseText(css: string, trace: boolean, strict: boolean = false): ParsedTextStatements {
    return parseTextStatements(css, {
        features: trace ? Features.TRACE_VALIDATION : Features.NONE,
        traceValidation: trace,
        strict,
    } as ParserOptions);
}

/**
 * true if a node of a text parsed by {@link parseText} would be dropped by the parser: the node or a node that contains
 * it is not valid
 * @param parsed
 * @param node
 */
export function isDroppedNode(parsed: ParsedTextStatements, node: number): boolean {
    for (let id: number = node; id !== 0; id = parsed.arena.parents[id]) {
        if (parsed.invalidNodes.includes(id)) {
            return true;
        }
    }

    return false;
}

/**
 * match tokens against parsed syntaxes
 * @param arena
 * @param syntax the syntax as text, to trace it
 * @param syntaxes
 * @param tokens
 * @param options
 */
export function match(
    arena: AstArena,
    syntax: string | null,
    key: string | null,
    syntaxes: ValidationToken[],
    tokens: Token[],
    options: ParserOptions,
): MatchResult {
    const result: ValidationMatch = matchAllSyntaxes(arena, syntaxes, createValidationContext(arena, tokens), options);
    let trace: ValidationTraceEntry[] | null = null;

    if (result.success && options.traceValidation === true) {
        key ??= syntax === null ? null : definitionKey(syntax);

        if (key !== null) {
            const shared: ValidationTrace | null = traceValid(arena, key, tokens, options);

            trace = shared === null ? null : resolveTrace(arena, tokens, shared, null);
        }

        if (trace === null && syntax !== null && /^\s*<[^<>]+>\s*$/.test(syntax)) {
            // a built-in type that is not compiled (`<length>`), or a value that the compiled syntax does not trace
            // (`color-mix()`): the type matched the value
            const significant: Token[] = tokens.filter(
                (token: Token) =>
                    arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[token] !== EnumToken.CommentTokenType,
            );

            if (significant.length > 0) {
                trace = [
                    {
                        syntax: syntax.trim(),
                        depth: 0,
                        start: significant[0],
                        end: significant[significant.length - 1],
                    },
                ];
            }
        }
    }

    return {
        valid: result.success,
        errors: result.success ? [] : result.errors,
        arena,
        tokens,
        trace,
    };
}

/**
 * the tokens of a node: the value of a declaration, or the token
 * @param arena
 * @param id
 */
export function nodeTokens(arena: AstArena, id: number): Token[] {
    if (id <= 0 || id > arena.current || arena.dataTypes[id] === 0) {
        throw new TypeError(`invalid id: ${id}`);
    }

    return arena.dataTypes[id] === EnumToken.DeclarationNodeType ? arena.tokens(id) : [id];
}
