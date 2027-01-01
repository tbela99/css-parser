/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { EnumToken, EnumAstNodeStatus } from '../ast/types.js';
import { lowercase } from '../parser/utils/text.js';
import { getSyntaxRule } from '../validation/config.js';
import { ValidationSyntaxGroupEnum } from '../validation/parser/typedef.js';
import { parseText, isDroppedNode } from './utils.js';

// the validation of a selector and of the prelude of an at-rule: the text is parsed in a new arena
/**
 * the states of a rule or an at-rule that is not valid. an unknown pseudo-class or at-rule is preserved by the parser:
 * it is not valid
 */
const invalidStates = EnumAstNodeStatus.ValidationFailed |
    EnumAstNodeStatus.Invalid |
    EnumAstNodeStatus.Malformed |
    EnumAstNodeStatus.Unknown;
/**
 * true when a text contains `;`, `{` or `}` outside of a string, a comment or an escape sequence: the text gives the
 * end of the statement, or it is more than a selector or a prelude
 * @param text
 */
function hasDelimiter(text) {
    let quote = null;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === "\\") {
            i++;
        }
        else if (quote !== null) {
            if (char === quote) {
                quote = null;
            }
        }
        else if (char === '"' || char === "'") {
            quote = char;
        }
        else if (char === "/" && text[i + 1] === "*") {
            const end = text.indexOf("*/", i + 2);
            i = end === -1 ? text.length : end + 1;
        }
        else if (char === "{" || char === "}" || char === ";") {
            return true;
        }
    }
    return false;
}
/**
 * throw when a text contains `{`, `}` or `;` outside of a string, a comment or an escape sequence: it is more than a
 * selector or a prelude
 * @param text
 * @param what the text, in the error message
 * @throws TypeError
 *
 * @internal
 */
function checkText(text, what) {
    if (hasDelimiter(text)) {
        throw new TypeError(`invalid ${what}: '${text}'`);
    }
}
/**
 * the result of the match of a parsed rule or at-rule
 * @param css the text that was parsed
 * @param types the node types that are expected
 * @param depth the depth of the node: 0 for a node of the stylesheet, 1 for a node in a rule or an at-rule that gives
 * its context (`.x{& .a{}}`, `@keyframes x{from{}}`)
 * @param strict the parse must report no error: the text is not valid when the parser recovered from an error
 *
 * @internal
 */
function matchNode(css, types, depth = 0, strict = false) {
    const parsed = parseText(css, false, strict);
    const { arena, ast, errors, invalidNodes } = parsed;
    // a statement that is not valid at the depth of the node, or above: the text is more than the node (`a {} b`)
    let dropped = false;
    for (const invalid of invalidNodes) {
        let level = 0;
        for (let parent = arena.parents[invalid]; parent !== 0; parent = arena.parents[parent]) {
            level++;
        }
        if (level <= depth + 1) {
            dropped = true;
            break;
        }
    }
    let node = arena.firstChild[ast];
    for (let i = 0; i < depth && node !== 0; i++) {
        node = arena.firstChild[node];
    }
    // the parser dropped the node: its errors are the errors of the parse
    if (dropped || node === 0 || !types.includes(arena.dataTypes[node]) || arena.nextSibling[node] !== 0) {
        return {
            valid: false,
            errors: errors.length > 0 ? errors : [{ action: "drop", message: `invalid input: '${css}'` }],
            arena,
            tokens: [],
            trace: null,
            // the parser drops the node that is not valid
            node: node !== 0 && types.includes(arena.dataTypes[node]) && !isDroppedNode(parsed, node) ? node : null,
        };
    }
    // strict: the text needed the fault tolerant parsing, the parser recovered from an error
    if (strict && errors.length > 0) {
        return { valid: false, errors, arena, tokens: arena.tokens(node), trace: null, node };
    }
    const valid = (arena.flags[node] & invalidStates) === 0;
    const nodeErrors = arena.getErrors(node);
    return {
        valid,
        errors: valid ? [] : nodeErrors != null && nodeErrors.length > 0 ? nodeErrors : errors,
        arena,
        tokens: arena.tokens(node),
        trace: null,
        node,
    };
}
/**
 * Validate a selector: it is parsed as a rule, in a new arena that is returned in the result. the parser does not drop
 * or change the rule: it is not minified and the empty rule is kept.
 *
 * the text may contain the block of the rule: `.a {}`. when it contains no `;`, `{` or `}`, an empty block is implied:
 * `.a` is `.a {}`. it is parsed with the error recovery of css, like a stylesheet: the end of the input closes the block
 * (`.a {` is `.a {}`). in strict mode, the input is not patched: the input that needs the error recovery is not valid
 *
 * ```ts
 * import {matchSelector} from '@tbela99/css-parser';
 *
 * console.log(matchSelector(`
 * .nav > li:hover,
 * .nav > li:focus-within`).valid); // true
 *
 * // not a valid argument
 * console.log(matchSelector(`a:not()`).valid); // false
 * // an unknown pseudo-class
 * console.log(matchSelector(`a:foo`).errors[0].message); // 'unknown pseudo-class'
 *
 * // the error recovery: the end of the input closes the block
 * console.log(matchSelector(`.a {`).valid); // true
 * console.log(matchSelector(`.a {`, true).valid); // false
 * // the implied block is in the parentheses that are open: there is no block
 * console.log(matchSelector(`:is(.a, .b`).valid); // false
 * console.log(matchSelector(`:is(.a, .b) {`).valid); // true
 * ```
 *
 * @param selector the selector, a selector list included, with or without its block
 * @param strict reject the input that needs the error recovery. false by default
 */
function matchSelector(selector, strict = false) {
    const { node, ...match } = matchNode(hasDelimiter(selector) ? selector : `${selector}{}`, [EnumToken.RuleNodeType], 0, strict);
    return { ...match, rule: node };
}
/**
 * the end of an at-rule whose prelude has none: a block (`{}`) when the at-rule has a block, `@media print {}`, a `;`
 * otherwise: a statement (`@import 'a.css';`), an at-rule whose block is optional (`@apply --a;`), an unknown at-rule
 * written without a block (`@foo bar;`). an unknown at-rule written with a block is parsed as it is written
 * @param name the name without `@`
 */
function atRuleEnd(name) {
    // a vendor prefixed at-rule has the syntax of the at-rule
    const rule = getSyntaxRule(ValidationSyntaxGroupEnum.AtRules, "@" + lowercase(name).replace(/^-[a-z]+-/, ""));
    return rule == null || rule.optionalBody || rule.getBlockRules() == null ? ";" : "{}";
}
/**
 * Validate an at-rule: its name and its prelude. it is parsed in a new arena that is returned in the result. the parser
 * does not drop or change the at-rule: it is not minified and the empty block is kept.
 *
 * the prelude may end the at-rule: `print {}`, `url(a.css);`. when it contains no `;`, `{` or `}`, the end is implied by
 * the syntax of the at-rule: an empty block when the at-rule has a block (`@media`), a `;` when it has none (`@import`),
 * when its block is optional (`@apply`) and when the at-rule is unknown (`@foo bar` is `@foo bar;`). it is parsed with the error recovery of css:
 * the end of the input closes the block (`print {` is `print {}`). in strict mode, the input is not patched: the input
 * that needs the error recovery is not valid
 *
 * ```ts
 * import {matchAtRule} from '@tbela99/css-parser';
 *
 * console.log(matchAtRule(`media`, `
 * screen and (width > 600px),
 * print`).valid); // true
 *
 * // `@import` is a statement
 * console.log(matchAtRule(`@import`, `url(a.css) layer(base)`).valid); // true
 *
 * // not a media feature
 * console.log(matchAtRule(`media`, `(widht > 600px)`).valid); // false
 * // an unknown at-rule
 * console.log(matchAtRule(`foo`, `bar`).errors[0].message); // 'unknown at-rule'
 *
 * // `@media` has a block
 * console.log(matchAtRule(`media`, `print;`).valid); // false
 * console.log(matchAtRule(`media`, `print {`).valid); // true
 * console.log(matchAtRule(`media`, `print {`, true).valid); // false
 * ```
 *
 * @param name the name of the at-rule, with or without `@`
 * @param prelude the prelude of the at-rule, with or without its end, empty when it has none (`@font-face`)
 * @param strict reject the input that needs the error recovery. false by default
 * @throws TypeError when the name is not an identifier
 */
function matchAtRule(name, prelude = "", strict = false) {
    if (name.startsWith("@")) {
        name = name.slice(1);
    }
    // an identifier. an escape sequence is accepted
    if (!/^-?-?(?:[a-zA-Z_\u0080-\uffff]|\\[^\n])(?:[\w\u0080-\uffff-]|\\[^\n])*$/.test(name)) {
        throw new TypeError(`invalid at-rule name: '${name}'`);
    }
    const { node, ...result } = matchNode(`@${name} ${prelude}${hasDelimiter(prelude) ? "" : atRuleEnd(name)}`, [EnumToken.AtRuleNodeType, EnumToken.KeyframesAtRuleNodeType], 0, strict);
    return { ...result, atRule: node };
}

export { checkText, matchAtRule, matchNode, matchSelector };
