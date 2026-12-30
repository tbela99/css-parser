/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { AstArena } from '../ast/arena.js';
import { EnumToken, Features, MergeRulesEnum } from '../ast/types.js';
import { doParseSync } from '../parser/parse.js';
import { SourceFile } from '../parser/source.js';
import { Tokenizer, createParseInfo } from '../parser/tokenize.js';
import { lowercase } from '../parser/utils/text.js';
import { traceValid, compiledMatcher } from '../validation/compiled/runtime.js';
import { resolveTrace } from '../validation/trace.js';
import { matchAllSyntaxes, createValidationContext } from '../validation/match.js';
import { hasSyntax, isDefined } from '../validation/config.js';
import { ValidationTokenEnum, ValidationSyntaxGroupEnum } from '../validation/parser/typedef.js';
import { parseSyntax } from '../validation/parser/parse.js';
import { parsedSyntaxes } from './type.js';

// the functions shared by the syntax matcher: the parsed syntaxes, the options and the match of tokens
/**
 * the parsed tokens of a syntax, cached
 * @param syntax
 */
function syntaxTokens(syntax) {
    let tokens = parsedSyntaxes.get(syntax);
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
function checkReferences(tokens) {
    for (const token of tokens) {
        if (Array.isArray(token)) {
            checkReferences(token);
            continue;
        }
        if (token == null || typeof token !== "object") {
            continue;
        }
        const { typ, val } = token;
        if (typ === ValidationTokenEnum.PropertyType && typeof val === "string") {
            if (!hasSyntax(val)) {
                throw new TypeError(`unknown type: <${val}>`);
            }
        }
        else if (typ === ValidationTokenEnum.DeclarationType && typeof val === "string") {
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
function definitionKey(syntax) {
    const declaration = syntax.match(/^\s*<'([\w-]+)'>\s*$/);
    if (declaration !== null) {
        return "declarations/" + lowercase(declaration[1]);
    }
    const type = syntax.match(/^\s*<([\w-]+(?:\(\))?)>\s*$/);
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
function sourceOf(arena, id) {
    return arena.sourceFiles.get(arena.getSource(id)) ?? new SourceFile("", [], null);
}
/**
 * the options of the validation
 * @param source
 * @param trace capture the trace of the match, see {@link Features.TRACE_VALIDATION}
 */
function validationOptions(source, trace) {
    return {
        validation: true,
        lenient: true,
        source,
        features: trace ? Features.DEFAULT | Features.TRACE_VALIDATION : Features.DEFAULT,
        traceValidation: trace,
    };
}
/**
 * parse and validate css text in a new arena, with the options that do not drop or alter the nodes and the tokens: no
 * minification, no merge of rules, no feature (the empty rules are kept). the invalid nodes are dropped: their errors are
 * in the result
 * @param css
 * @param trace capture the validation trace, see {@link Features.TRACE_VALIDATION}
 * @param strict reject the malformed input, see {@link ParserOptions.strict}
 * @param events the handlers of the parser events, see {@link ParserOptions.events}
 */
function parseText(css, trace, strict = false, events = null) {
    const source = new SourceFile(css, [], null);
    return {
        ...doParseSync(new Tokenizer(createParseInfo(css, source)), {
            setParent: false,
            minify: false,
            mergeRules: MergeRulesEnum.None,
            features: trace ? Features.TRACE_VALIDATION : Features.NONE,
            resolveUrls: false,
            validation: true,
            lenient: true,
            strict,
            ...(events == null ? null : { events }),
            arena: new AstArena(),
            source,
            sourcesMap: new Map([[source.id, source]]),
        }),
        source,
    };
}
/**
 * match tokens against parsed syntaxes
 * @param arena
 * @param syntax the syntax as text, to trace it
 * @param syntaxes
 * @param tokens
 * @param options
 */
function match(arena, syntax, key, syntaxes, tokens, options) {
    const result = matchAllSyntaxes(arena, syntaxes, createValidationContext(arena, tokens), options);
    let trace = null;
    if (result.success && options.traceValidation === true) {
        key ??= syntax === null ? null : definitionKey(syntax);
        if (key !== null) {
            const shared = traceValid(arena, key, tokens, options);
            trace = shared === null ? null : resolveTrace(arena, tokens, shared, null);
        }
        if (trace === null && syntax !== null && /^\s*<[^<>]+>\s*$/.test(syntax)) {
            // a built-in type that is not compiled (`<length>`), or a value that the compiled syntax does not trace
            // (`color-mix()`): the type matched the value
            const significant = tokens.filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[token] !== EnumToken.CommentTokenType);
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
function nodeTokens(arena, id) {
    if (id <= 0 || id > arena.current || arena.dataTypes[id] === 0) {
        throw new TypeError(`invalid id: ${id}`);
    }
    return arena.dataTypes[id] === EnumToken.DeclarationNodeType ? arena.tokens(id) : [id];
}

export { definitionKey, match, nodeTokens, parseText, sourceOf, syntaxTokens, validationOptions };
