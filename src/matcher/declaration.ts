// validate declarations, from strings or from the ids of an arena. see files/syntax.md

import type { AstNode, ParserOptions, Token } from "../@types/index.d.ts";
import { AstArena } from "../ast/arena.ts";
import { EnumAstNodeStatus, EnumToken } from "../ast/types.ts";
import { getDeclarationSyntax } from "../parser/utils/declaration.ts";
import { lowercase } from "../parser/utils/text.ts";
import type { ValidationToken } from "../validation/parser/types.d.ts";
import type { DeclarationMatchResult } from "./type.ts";
import { isDroppedNode, match, parseText, sourceOf, validationOptions } from "./utils.ts";

/**
 * the state of a declaration that is not valid
 */
const invalidStates: number =
    EnumAstNodeStatus.ValidationFailed | EnumAstNodeStatus.Invalid | EnumAstNodeStatus.Malformed;

/**
 * Validate a declaration: a name and its value, in a rule (by default) or in an at-rule. the value is matched
 * against the syntax of the declaration, or of the descriptor of the at-rule.
 *
 * ```ts
 * import {matchDeclaration} from '@tbela99/css-parser';
 *
 * // a descriptor of @font-face
 * console.log(matchDeclaration('src', 'url("a.woff2") format("woff2")', '@font-face').valid); // true
 * // not a declaration of a rule
 * console.log(matchDeclaration('src', 'url("a.woff2")').valid); // false
 * ```
 *
 * @param name the name of the declaration or of the descriptor
 * @param value its value. it is the end of the input: a function that is open at its end is closed, `rgb(1 2 3` is
 * `rgb(1 2 3)`
 * @param parent the rule or the at-rule that contains the declaration: a selector (`.a`, the default) or an at-rule
 * and its prelude (`@font-face`, `@page :first`)
 * @param strict reject the malformed value: a function that is open at its end is not closed. false by default
 * @throws TypeError when the name is not an identifier, or when the value is not one declaration value: it contains
 * `;`, `{` or `}`
 */
export function matchDeclaration(
    name: string,
    value: string,
    parent?: string,
    strict?: boolean,
): DeclarationMatchResult;

/**
 * Validate a declaration of an arena: its value is matched against the syntax of the declaration, or of the descriptor of
 * the at-rule that contains it. the declaration is not changed: its state and its errors are the ones of the parse.
 * `validateSyntax()` validates it and updates it.
 *
 * ```ts
 * import {parse, matchDeclaration} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     width: 10px;
 * }`);
 * const width = arena.firstChild[arena.firstChild[ast]];
 *
 * console.log(matchDeclaration(arena, width).valid); // true
 * ```
 *
 * @param arena the arena of the declaration
 * @param id the declaration
 */
export function matchDeclaration(arena: AstArena, id: AstNode): DeclarationMatchResult;

export function matchDeclaration(
    ...args:
        | [name: string, value: string, parent?: string, strict?: boolean]
        | [arena: AstArena, id: AstNode]
): DeclarationMatchResult {
    if (typeof args[0] === "string") {
        return matchDeclarationText(
            args[0],
            args[1] as string,
            (args[2] as string | undefined) ?? ".x",
            args[3] === true,
        );
    }

    return matchDeclarationNode(args[0], args[1] as AstNode, true);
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
export function matchDeclarationNode(arena: AstArena, id: AstNode, trace: boolean): DeclarationMatchResult {
    if (id <= 0 || id > arena.current || arena.dataTypes[id] !== EnumToken.DeclarationNodeType) {
        throw new TypeError(`not a declaration: ${id}`);
    }

    // the syntax depends on the at-rule that contains the declaration
    const name: string = lowercase(arena.getName(id));
    const parent: number = arena.parents[id];
    const isAtRule: boolean = parent !== 0 && arena.dataTypes[parent] === EnumToken.AtRuleNodeType;
    const syntaxes: ValidationToken[] | null = name.startsWith("--")
        ? null
        : getDeclarationSyntax(
              arena,
              name,
              parent === 0 ? null : parent,
              isAtRule,
              isAtRule ? lowercase(arena.resolveString(arena.name[parent])) : null,
          );
    const options: ParserOptions = validationOptions(sourceOf(arena, id), trace);
    const tokens: Token[] = arena.tokens(id);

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
function unknownDeclaration(
    arena: AstArena,
    id: AstNode,
    tokens: Token[],
    options: ParserOptions,
): DeclarationMatchResult {
    return {
        valid: false,
        errors: [
            {
                action: "drop",
                message: "unknown declaration",
                node: id,
                location: [options.source!.file, ...options.source!.lineStarts.getOffsets(arena.getSpanStart(id))],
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
function matchDeclarationText(name: string, value: string, parent: string, strict: boolean): DeclarationMatchResult {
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
    const rule: number = arena.firstChild[ast];
    const first: number = rule === 0 ? 0 : arena.firstChild[rule];
    const declaration: number = strict && first !== 0 && isDroppedNode(parsed, first) ? 0 : first;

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

    if (
        rule === 0 ||
        arena.nextSibling[rule] !== 0 ||
        declaration === 0 ||
        arena.nextSibling[declaration] !== 0 ||
        arena.dataTypes[declaration] !== EnumToken.DeclarationNodeType
    ) {
        throw new TypeError(`invalid declaration: '${name}: ${value}' in '${parent}'`);
    }

    const tokens: Token[] = arena.tokens(declaration);
    const flags: number = arena.flags[declaration];
    const parseOptions: ParserOptions = validationOptions(source, true);

    if ((flags & EnumAstNodeStatus.Unknown) !== 0 && !name.startsWith("--")) {
        return unknownDeclaration(arena, declaration, tokens, parseOptions);
    }

    const valid: boolean = (flags & invalidStates) === 0;

    return {
        valid,
        errors: valid ? [] : (arena.getErrors(declaration) ?? []),
        arena,
        tokens,
        trace: valid ? arena.getTrace(declaration) : null,
        declaration,
    };
}
