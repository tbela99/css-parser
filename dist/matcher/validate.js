/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus } from '../ast/types.js';
import { lowercase } from '../parser/utils/text.js';
import { parseRawText } from '../parser/parse.js';
import { traceValid } from '../validation/compiled/runtime.js';
import { matchDeclarationNode } from './declaration.js';
import { checkText, matchNode } from './rule.js';
import { sourceOf, validationOptions } from './utils.js';

// the validation of a node of an arena, in place: its state, its errors and the trace of a declaration are updated
/**
 * the validation states of a node: they are replaced when it is validated
 */
const validationStates = EnumAstNodeStatus.Validated |
    EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.Unvalidated |
    EnumAstNodeStatus.ValidationFailed |
    EnumAstNodeStatus.Unknown |
    EnumAstNodeStatus.Malformed;
/**
 * the nodes that {@link validateSyntax} validates
 */
const validatedTypes = new Set([
    EnumToken.DeclarationNodeType,
    EnumToken.RuleNodeType,
    EnumToken.AtRuleNodeType,
    EnumToken.KeyframesRuleNodeType,
    EnumToken.KeyframesAtRuleNodeType,
]);
/**
 * Validate a node of an arena again, and update it: its state, its errors and, on request, the validation trace of a
 * declaration. the other flags of the node, like `!important`, are kept. the stylesheet is not parsed again and the
 * node is not dropped when it is not valid.
 *
 * - a declaration: its value is matched against the syntax of the declaration, or of the descriptor of its at-rule
 * - a rule: its selector, in the context of the rules and the at-rules that contain it (`& .b` in a rule, `from` in
 *   `@keyframes`)
 * - an at-rule: its name and its prelude, in the context of the nodes that contain it
 * - a stylesheet: nothing, its children are validated with {@link ValidateSyntaxOptions.recursive}
 *
 * the children of a rule or an at-rule are not validated, unless {@link ValidateSyntaxOptions.recursive} is true.
 * the selector of a rule and the name and the prelude of an at-rule are validated as they are rendered: the strings of
 * the node (`arena.getSelector()`, `arena.getName()` and `arena.getValue()`).
 *
 * a raw node ({@link EnumAstNodeStatus.Raw}, see `ParseMode.WHITE_SPACE`) is parsed first: the tokens of its value, its
 * selector or its prelude replace its raw text, the flag {@link EnumAstNodeStatus.Raw} is removed, then it is
 * validated. the parser never does it: the raw nodes are parsed and validated by this function only.
 *
 * the parser resets the validation of a declaration that a visitor alters (its name, its value or its `!important`):
 * its state is {@link EnumAstNodeStatus.Unvalidated}, it has no errors and no trace. call this function to validate it.
 * a declaration that a visitor creates or parses keeps the state that its parse or its creator set. when the
 * stylesheet is minified, the removal of the duplicate declarations validates the unvalidated declarations it compares,
 * without a trace.
 *
 * - a valid node is {@link EnumAstNodeStatus.Validated}. the trace of a valid declaration is captured with
 *   {@link ValidateSyntaxOptions.trace}, see {@link AstArena.getTrace}
 * - a node that does not match its syntax is {@link EnumAstNodeStatus.ValidationFailed}
 * - a declaration that has no syntax, an unknown pseudo-class and an unknown at-rule are
 *   {@link EnumAstNodeStatus.Unknown}
 * - a custom property accepts any value: it is {@link EnumAstNodeStatus.Unvalidated}
 *
 * ```ts
 * import {parse, validateSyntax, EnumAstNodeStatus, EnumToken} from '@tbela99/css-parser';
 *
 * const {arena, ast} = await parse(`
 * .a {
 *     color: red;
 * }`, {
 *     validation: true,
 *     minify: false,
 *     visitor: {
 *         Declaration: {
 *             // the value is changed: the declaration is unvalidated
 *             color: (arena, node) => arena.setTokens(node, arena.createToken(EnumToken.IdenTokenType, 'auto')),
 *         },
 *     },
 * });
 * const rule = arena.firstChild[ast];
 * const color = arena.firstChild[rule];
 *
 * console.log((arena.flags[color] & EnumAstNodeStatus.Unvalidated) !== 0); // true
 * console.log(validateSyntax(arena, color).valid); // false
 * console.log((arena.flags[color] & EnumAstNodeStatus.ValidationFailed) !== 0); // true
 *
 * // the selector of the rule only
 * console.log(validateSyntax(arena, rule).valid); // true
 * // the rule and its declarations
 * console.log(validateSyntax(arena, rule, {recursive: true}).invalid); // [color]
 * ```
 *
 * @param arena the arena of the node
 * @param id a declaration, a rule, an at-rule or a stylesheet, or a token of one of them
 * @param options the trace of the declarations and the validation of the children
 * @returns the result of the validation of the node, and of its children when they are validated
 * @throws TypeError when the id is not a node or a token of a node
 */
function validateSyntax(arena, id, options = {}) {
    let node = id;
    // the node of a token
    while (node > 0 &&
        node <= arena.current &&
        arena.dataTypes[node] !== 0 &&
        arena.dataTypes[node] !== EnumToken.StyleSheetNodeType &&
        !validatedTypes.has(arena.dataTypes[node])) {
        node = arena.parents[node];
    }
    if (node <= 0 ||
        node > arena.current ||
        (arena.dataTypes[node] !== EnumToken.StyleSheetNodeType && !validatedTypes.has(arena.dataTypes[node]))) {
        throw new TypeError(`not a node or a token of a node: ${id}`);
    }
    const trace = options.trace === true;
    const invalid = [];
    const errors = [];
    const result = validateNode(arena, node, trace);
    if (!result.valid) {
        invalid.push(node);
        errors.push(...result.errors);
    }
    if (options.recursive === true) {
        for (const child of arena.walk(node)) {
            if (child !== node && validatedTypes.has(arena.dataTypes[child])) {
                const childResult = validateNode(arena, child, trace);
                if (!childResult.valid) {
                    invalid.push(child);
                    errors.push(...childResult.errors);
                }
            }
        }
    }
    return {
        valid: invalid.length === 0,
        errors,
        arena,
        tokens: arena.dataTypes[node] === EnumToken.StyleSheetNodeType ? [] : arena.tokens(node),
        trace: trace && arena.dataTypes[node] === EnumToken.DeclarationNodeType ? arena.getTrace(id) : null,
        node,
        invalid,
    };
}
/**
 * validate one node and update its state and its errors
 * @param arena
 * @param node a declaration, a rule, an at-rule or a stylesheet
 * @param trace capture the trace of a declaration
 */
function validateNode(arena, node, trace) {
    // a raw node (see EnumAstNodeStatus.Raw) is parsed first: its tokens replace the raw text
    if (arena.dataTypes[node] !== EnumToken.StyleSheetNodeType) {
        parseRawText(arena, node);
    }
    switch (arena.dataTypes[node]) {
        case EnumToken.DeclarationNodeType:
            return validateDeclaration(arena, node, trace);
        case EnumToken.StyleSheetNodeType:
            return { valid: true, errors: [] };
        default:
            return validateRule(arena, node);
    }
}
/**
 * validate a declaration and update its state, its errors and its trace
 * @param arena
 * @param declaration
 * @param trace capture its trace
 */
function validateDeclaration(arena, declaration, trace) {
    const name = lowercase(arena.getName(declaration));
    const parent = arena.parents[declaration];
    const isAtRule = parent !== 0 && arena.dataTypes[parent] === EnumToken.AtRuleNodeType;
    const result = matchDeclarationNode(arena, declaration, false);
    let shared = null;
    let state;
    if (name.startsWith("--")) {
        state = EnumAstNodeStatus.Unvalidated;
    }
    else if (result.valid) {
        state = EnumAstNodeStatus.Validated;
        // the trace of an at-rule descriptor is not compiled
        if (trace && !isAtRule) {
            const options = validationOptions(sourceOf(arena, declaration), true);
            shared = traceValid(arena, "declarations/" + name, result.tokens, options);
        }
    }
    else {
        state =
            result.errors.length > 0 && result.errors[0].message === "unknown declaration"
                ? EnumAstNodeStatus.Unknown
                : EnumAstNodeStatus.ValidationFailed;
    }
    setState(arena, declaration, state, result.valid ? null : result.errors);
    arena.setTrace(declaration, shared);
    return { valid: result.valid, errors: result.valid ? [] : result.errors };
}
/**
 * validate the selector of a rule, or the name and the prelude of an at-rule, and update its state and its errors. the
 * text is parsed in a new arena, in the context of the nodes that contain the node: the node is not changed
 * @param arena
 * @param node a rule or an at-rule
 */
function validateRule(arena, node) {
    let result;
    try {
        const isAtRule = arena.dataTypes[node] === EnumToken.AtRuleNodeType ||
            arena.dataTypes[node] === EnumToken.KeyframesAtRuleNodeType;
        // the selector, or the name and the prelude, are one selector or one prelude: `.a {` is not a selector
        checkText(isAtRule ? arena.getName(node) + " " + arena.getValue(node) : arena.getSelector(node), isAtRule ? "at-rule prelude" : "selector");
        let css = header(arena, node) + (arena.hasChildren(node) ? "{}" : ";");
        let depth = 0;
        // the context: the rules and the at-rules that contain the node
        for (let parent = arena.parents[node]; parent !== 0; parent = arena.parents[parent]) {
            if (!validatedTypes.has(arena.dataTypes[parent])) {
                break;
            }
            css = `${header(arena, parent)}{${css}}`;
            depth++;
        }
        result = matchNode(css, [arena.dataTypes[node]], depth);
    }
    catch (error) {
        // a text that is not a selector or a prelude: `{`, `}` or `;`
        result = {
            valid: false,
            errors: [{ action: "drop", message: error.message }],
            arena: arena,
            tokens: [],
            trace: null,
            node: null,
        };
    }
    const unknown = result.node !== null && (result.arena.flags[result.node] & EnumAstNodeStatus.Unknown) !== 0;
    // the errors are located at the node: the tokens of the text are in the arena of the result
    const source = sourceOf(arena, node);
    const errors = result.valid
        ? []
        : result.errors.map((error) => ({
            ...error,
            node,
            location: [source.file, ...source.lineStarts.getOffsets(arena.getSpanStart(node))],
        }));
    setState(arena, node, result.valid
        ? EnumAstNodeStatus.Validated
        : unknown
            ? EnumAstNodeStatus.Unknown
            : EnumAstNodeStatus.ValidationFailed, errors);
    return { valid: result.valid, errors };
}
/**
 * the text of a rule or an at-rule before its block: the selector, or `@` the name and the prelude
 * @param arena
 * @param node
 */
function header(arena, node) {
    if (arena.dataTypes[node] === EnumToken.AtRuleNodeType || arena.dataTypes[node] === EnumToken.KeyframesAtRuleNodeType) {
        const prelude = arena.getValue(node);
        return "@" + arena.getName(node) + (prelude === "" ? "" : " " + prelude);
    }
    return arena.getSelector(node);
}
/**
 * replace the validation state and the errors of a node: its other flags are kept
 * @param arena
 * @param node
 * @param state
 * @param errors null or empty when the node is valid
 */
function setState(arena, node, state, errors) {
    arena.flags[node] = (arena.flags[node] & ~validationStates) | state;
    arena.setErrors(node, errors);
}

export { validateSyntax };
