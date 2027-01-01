/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus } from '../ast/types.js';
import { getDeclarationSyntax } from '../parser/utils/declaration.js';
import { lowercase } from '../parser/utils/text.js';
import { parseText, isDroppedNode, validationOptions, sourceOf, match } from './utils.js';

// validate declarations, from strings or from the ids of an arena. see files/syntax.md
/**
 * the state of a declaration that is not valid
 */
const invalidStates = EnumAstNodeStatus.ValidationFailed | EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Malformed;
function matchDeclaration(...args) {
    if (typeof args[0] === "string") {
        return matchDeclarationText(args[0], args[1], args[2] ?? ".x", args[3] === true);
    }
    return matchDeclarationNode(args[0], args[1], true);
}
/**
 * {@link matchDeclaration} of a declaration of an arena
 * @param arena
 * @param id the declaration
 * @param trace capture the trace of the match
 * @throws TypeError when the id is not a declaration
 *
 * @internal
 */
function matchDeclarationNode(arena, id, trace) {
    if (id <= 0 || id > arena.current || arena.dataTypes[id] !== EnumToken.DeclarationNodeType) {
        throw new TypeError(`not a declaration: ${id}`);
    }
    // the syntax depends on the at-rule that contains the declaration
    const name = lowercase(arena.getName(id));
    const parent = arena.parents[id];
    const isAtRule = parent !== 0 && arena.dataTypes[parent] === EnumToken.AtRuleNodeType;
    const syntaxes = name.startsWith("--")
        ? null
        : getDeclarationSyntax(arena, name, parent === 0 ? null : parent, isAtRule, isAtRule ? lowercase(arena.resolveString(arena.name[parent])) : null);
    const options = validationOptions(sourceOf(arena, id), trace);
    const tokens = arena.tokens(id);
    // a custom property accepts any value
    if (name.startsWith("--")) {
        return { valid: true, errors: [], arena, tokens, trace: null, declaration: id };
    }
    if (syntaxes == null) {
        return unknownDeclaration(arena, id, tokens, options);
    }
    return {
        ...match(arena, null, isAtRule ? null : "declarations/" + name, syntaxes, tokens, options),
        declaration: id,
    };
}
/**
 * the result of a declaration whose name is not known
 * @param arena
 * @param id
 * @param tokens
 * @param options
 */
function unknownDeclaration(arena, id, tokens, options) {
    return {
        valid: false,
        errors: [
            {
                action: "drop",
                message: "unknown declaration",
                node: id,
                location: [options.source.file, ...options.source.lineStarts.getOffsets(arena.getSpanStart(id))],
            },
        ],
        arena,
        tokens,
        trace: null,
        declaration: id,
    };
}
/**
 * {@link matchDeclaration} of a name and a value
 * @param name
 * @param value
 * @param parent
 * @param strict
 */
function matchDeclarationText(name, value, parent, strict) {
    // an identifier, a custom property included. an escape sequence is accepted
    if (!/^-?-?(?:[a-zA-Z_\u0080-\uffff]|\\[^\n])(?:[\w\u0080-\uffff-]|\\[^\n])*$/.test(name)) {
        throw new TypeError(`invalid declaration name: '${name}'`);
    }
    // the value is the end of the input, like the last declaration of a stylesheet: the end of the input closes its
    // open functions and the block. strict: the input is not patched, the block is closed
    const parsed = parseText(`${parent}{${name}:${value}${strict ? "}" : ""}`, true, strict);
    const { arena, ast, source, errors } = parsed;
    // the value is one declaration value: the stylesheet is the rule (or the at-rule) and the declaration. the parser
    // drops the declaration that is not valid in strict mode
    const rule = arena.firstChild[ast];
    const first = rule === 0 ? 0 : arena.firstChild[rule];
    const declaration = strict && first !== 0 && isDroppedNode(parsed, first) ? 0 : first;
    // strict: the malformed input is dropped by the parser, the declaration does not match
    if (strict && errors.length > 0) {
        return {
            valid: false,
            errors,
            arena,
            tokens: declaration === 0 ? [] : arena.tokens(declaration),
            trace: null,
            declaration,
        };
    }
    if (rule === 0 ||
        arena.nextSibling[rule] !== 0 ||
        declaration === 0 ||
        arena.nextSibling[declaration] !== 0 ||
        arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType) {
        throw new TypeError(`invalid declaration: '${name}: ${value}' in '${parent}'`);
    }
    const tokens = arena.tokens(declaration);
    const flags = arena.flags[declaration];
    const parseOptions = validationOptions(source, true);
    if ((flags & EnumAstNodeStatus.Unknown) !== 0 && !name.startsWith("--")) {
        return unknownDeclaration(arena, declaration, tokens, parseOptions);
    }
    const valid = (flags & invalidStates) === 0;
    return {
        valid,
        errors: valid ? [] : (arena.getErrors(declaration) ?? []),
        arena,
        tokens,
        trace: valid ? arena.getTrace(declaration) : null,
        declaration,
    };
}

export { matchDeclaration, matchDeclarationNode };
