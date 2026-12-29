/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { lowercase } from '../parser/utils/text.js';
import { addUserSyntaxes, clearUserSyntaxes, removeUserSyntaxes, isDefined } from '../validation/config.js';
import { clearMediaFeatures } from './media.js';
import { resetFirstSets } from '../validation/first.js';
import { resetKeywordValues } from '../validation/match.js';
import { parseSyntax } from '../validation/parser/parse.js';
import { ValidationSyntaxGroupEnum, ValidationTokenEnum } from '../validation/parser/typedef.js';
import { resetDerivedStrings } from '../ast/strings.js';
import { parsedSyntaxes } from './type.js';

// the user syntaxes: add, change and remove the syntaxes that augment the syntaxes of the library. see
// files/syntax.md
/**
 * the tokens of a syntax that the syntax parser leaves when the syntax is malformed: an unbalanced bracket, `<` or `>`
 */
const malformedTokens = new Set([
    ValidationTokenEnum.OpenBracket,
    ValidationTokenEnum.CloseBracket,
    ValidationTokenEnum.OpenCurlyBrace,
    ValidationTokenEnum.CloseCurlyBrace,
    ValidationTokenEnum.LessThan,
    ValidationTokenEnum.GreaterThan,
    ValidationTokenEnum.Pipe,
    ValidationTokenEnum.Column,
    ValidationTokenEnum.Ampersand,
]);
/**
 * true if a parsed syntax is well formed: no unbalanced bracket and no empty alternative (`a | | b`)
 * @param value a syntax token, a list of syntax tokens or a property of a syntax token
 */
function wellFormed(value) {
    if (Array.isArray(value)) {
        return value.every(wellFormed);
    }
    if (value === null || typeof value !== "object") {
        return true;
    }
    const token = value;
    if (malformedTokens.has(token.typ)) {
        return false;
    }
    // the alternatives of `|`, `||` and `&&`
    if ((token.typ === ValidationTokenEnum.PipeToken ||
        token.typ === ValidationTokenEnum.ColumnToken ||
        token.typ === ValidationTokenEnum.AmpersandToken) &&
        Array.isArray(token.chi) &&
        token.chi.some((alternative) => Array.isArray(alternative) && alternative.length === 0)) {
        return false;
    }
    return Object.values(token).every(wellFormed);
}
/**
 * the names of the groups, by group, see {@link UserSyntaxes}
 */
const userGroupKeys = new Map([
    [ValidationSyntaxGroupEnum.Declarations, /^-?[a-z][a-z0-9-]*$/],
    [ValidationSyntaxGroupEnum.Syntaxes, /^-?[a-zA-Z][\w-]*(?:\(\))?$/],
    [ValidationSyntaxGroupEnum.Types, /^-?[a-zA-Z][\w-]*$/],
    [ValidationSyntaxGroupEnum.Selectors, /^::?-?[a-z][a-z0-9-]*(?:\(\))?$/],
    [ValidationSyntaxGroupEnum.AtRules, /^@-?[a-z][a-z0-9-]*$/],
]);
/**
 * the at-rules whose prelude is validated by the parser, not by its syntax (see `parseAtRule()` in
 * src/parser/parse.ts): their prelude cannot be augmented
 */
const parsedPreludes = new Set([
    "charset",
    "container",
    "custom-media",
    "else",
    "font-feature-values",
    "import",
    "keyframes",
    "media",
    "namespace",
    "page",
    "scope",
    "supports",
    "value",
    "when",
]);
/**
 * parse a user syntax
 * @param syntax
 * @param name the name of the syntax, for the error
 * @param atRule the syntax of an at-rule: `@name <prelude> { <block> }`
 * @throws TypeError if the syntax is not well formed
 */
function checkSyntax(syntax, name, atRule = false) {
    if (typeof syntax !== "string" || syntax.trim() === "") {
        throw new TypeError(`invalid syntax of '${name}': ${JSON.stringify(syntax)}`);
    }
    let parsed;
    try {
        parsed = parseSyntax(syntax);
    }
    catch {
        throw new TypeError(`invalid syntax of '${name}': '${syntax}'`);
    }
    if (atRule) {
        // the name, the prelude, then the block if any
        const open = parsed.findIndex((token) => token.typ === ValidationTokenEnum.OpenCurlyBrace);
        const close = parsed.findIndex((token) => token.typ === ValidationTokenEnum.CloseCurlyBrace);
        if (parsed[0]?.typ !== ValidationTokenEnum.AtRule ||
            "@" + lowercase(parsed[0].val) !== name ||
            (open === -1) !== (close === -1) ||
            close < open ||
            parsed.slice(close + 1).some((token) => token.typ !== ValidationTokenEnum.Whitespace)) {
            throw new TypeError(`invalid syntax of '${name}': '${syntax}'`);
        }
        parsed = parsed.filter((token, index) => index !== open && index !== close);
    }
    if (parsed.length === 0 || !wellFormed(parsed)) {
        throw new TypeError(`invalid syntax of '${name}': '${syntax}'`);
    }
    return syntax.trim();
}
/**
 * Add user syntaxes to the syntaxes that validate the stylesheets: declarations, functions, types, pseudo classes,
 * pseudo elements and at-rules. the syntaxes are organized like the syntaxes of the library (see {@link UserSyntaxes}).
 *
 * the syntaxes of the library are augmented, never replaced, like the syntaxes of scripts/local-patch.json: they are
 * always matched first, the user syntaxes are matched when they do not match. the values they match are validated, and
 * minified, as before:
 *
 * - a name that is not defined gets the user syntax: a declaration, a type, a function, a pseudo class or an at-rule
 * - a declaration, a type, a function or a pseudo function that is defined is augmented. every syntax that references it
 *   accepts its user syntax: a keyword added to the type `bg-position` (`ValidationSyntaxGroupEnum.Syntaxes`) is
 *   accepted by `background-position` and `background`, a keyword added to the declaration `background-position` is
 *   accepted by `background-position` only
 * - the prelude and the descriptors of an at-rule that is defined are augmented, the other descriptors are added. the
 *   preludes that the parser validates itself (`@media`, `@supports`, `@import`, ...) cannot be augmented
 * - a name added again with another syntax is augmented again. a syntax that is already added is not added again
 *
 * the syntaxes are global: they apply to every parse and every match that follows. the values that the syntaxes of the
 * library match are validated as fast as before.
 *
 * ```ts
 * import {addUserSyntax, matchDeclaration, transform, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({
 *     [ValidationSyntaxGroupEnum.Syntaxes]: {
 *         // a new function
 *         'brand()': {syntax: 'brand( <integer [1,9]> )'},
 *         // accepted where a color is
 *         'color': {syntax: '<brand()>'},
 *         // a new keyword of background-position and background
 *         'bg-position': {syntax: 'middle'}
 *     },
 *     [ValidationSyntaxGroupEnum.Declarations]: {
 *         // a new declaration
 *         'tint': {syntax: 'none | <color>'}
 *     },
 *     [ValidationSyntaxGroupEnum.AtRules]: {
 *         '@font-face': {descriptors: {'brand-weight': '<integer>'}}
 *     }
 * });
 *
 * console.debug(matchDeclaration('border', '1px solid brand(3)').valid); // true
 * console.debug(matchDeclaration('tint', 'red').valid); // true
 *
 * const css = `
 * .a {
 *     tint: brand(3);
 *     border-color: brand(12);
 * }`;
 *
 * const result = await transform(css, {validation: true});
 * // the error of border-color: brand(12) is reported
 * ```
 *
 * @param syntaxes the user syntaxes, by group and by name
 * @throws TypeError if a group, a name or a syntax is not valid, or if a syntax cannot be augmented (a pseudo class
 * or a pseudo element that is defined, the prelude of `@media`, ...). no syntax is added then
 */
function addUserSyntax(syntaxes) {
    if (addUserSyntaxes(userDefinitions(syntaxes)) > 0) {
        resetUserCaches();
    }
}
/**
 * Modify user syntaxes (see {@link addUserSyntax}): the user syntaxes of the names that are given are replaced, the
 * syntaxes of the library are not changed. for an at-rule, its user prelude is replaced if a syntax is given, and the
 * user descriptors that are given are replaced: its other user descriptors are kept.
 *
 * ```ts
 * import {addUserSyntax, setUserSyntax, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'none | <color>'}}});
 * // tint accepts auto | <color>: none is no longer valid
 * setUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'auto | <color>'}}});
 * ```
 *
 * @param syntaxes the user syntaxes, by group and by name
 * @throws TypeError like {@link addUserSyntax}. no syntax is changed then
 */
function setUserSyntax(syntaxes) {
    const definitions = userDefinitions(syntaxes);
    removeUserSyntaxes(definitions.map(({ group, key, node }) => group === ValidationSyntaxGroupEnum.AtRules
        ? { group, key, descriptors: Object.keys(node.descriptors ?? {}), prelude: node.syntax != null }
        : { group, key }));
    addUserSyntaxes(definitions);
    resetUserCaches();
}
/**
 * Remove user syntaxes (see {@link addUserSyntax}): the syntaxes of the library are not changed. a name that has no
 * user syntax is ignored.
 *
 * ```ts
 * import {removeUserSyntax, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * removeUserSyntax({
 *     [ValidationSyntaxGroupEnum.Declarations]: ['tint'],
 *     // the user syntax of the type: the syntax of the library is kept
 *     [ValidationSyntaxGroupEnum.Syntaxes]: ['color'],
 *     // a user descriptor of @font-face
 *     [ValidationSyntaxGroupEnum.AtRules]: {'@font-face': ['brand-weight']}
 * });
 * ```
 *
 * @param names the names, by group
 * @returns the number of user syntaxes that were removed
 * @throws TypeError if a group is not supported
 */
function removeUserSyntax(names) {
    if (names == null || typeof names !== "object") {
        throw new TypeError("invalid syntax names");
    }
    const removed = [];
    for (const [group, value] of Object.entries(names)) {
        if (!userGroupKeys.has(group)) {
            throw new TypeError(`unsupported syntax group: '${group}'`);
        }
        if (Array.isArray(value)) {
            for (const name of value) {
                removed.push({ group: group, key: userKey(group, String(name)) });
            }
        }
        else if (value != null && typeof value === "object" && group === ValidationSyntaxGroupEnum.AtRules) {
            for (const [name, descriptors] of Object.entries(value)) {
                removed.push({
                    group: group,
                    key: userKey(group, name),
                    descriptors: (descriptors ?? []).map((descriptor) => lowercase(descriptor)),
                });
            }
        }
        else {
            throw new TypeError(`invalid syntax names of '${group}'`);
        }
    }
    const count = removeUserSyntaxes(removed);
    if (count > 0) {
        resetUserCaches();
    }
    return count;
}
/**
 * Remove all the user syntaxes and all the user media features (see {@link addUserSyntax} and `defineMediaFeature()`),
 * and free what was computed from them: the validation uses the syntaxes and the media features of the library only.
 * They are kept until they are removed otherwise: in a long-running process, call it when a task that defined them
 * ends.
 *
 * ```ts
 * import {addUserSyntax, clearUserSyntax, defineMediaFeature, MediaFeatureType, ValidationSyntaxGroupEnum} from '@tbela99/css-parser';
 *
 * addUserSyntax({[ValidationSyntaxGroupEnum.Declarations]: {'tint': {syntax: 'none | <color>'}}});
 * defineMediaFeature(`foldable`, {type: MediaFeatureType.BooleanType});
 *
 * console.log(clearUserSyntax()); // 2
 * console.log(clearUserSyntax()); // 0
 * ```
 *
 * @returns the number of user syntaxes and user media features that were removed
 */
function clearUserSyntax() {
    const count = clearUserSyntaxes() + clearMediaFeatures();
    // nothing is computed again when there was nothing to remove: it can be called at the end of each task
    if (count > 0) {
        resetUserCaches();
    }
    return count;
}
/**
 * the key of a user syntax: the names are case-insensitive, except the types
 * @param group
 * @param name
 */
function userKey(group, name) {
    return name.endsWith("()") || group !== ValidationSyntaxGroupEnum.Syntaxes ? lowercase(name) : name;
}
/**
 * forget what was computed from the previous syntaxes
 */
function resetUserCaches() {
    resetFirstSets();
    resetKeywordValues();
    resetDerivedStrings();
    parsedSyntaxes.clear();
}
/**
 * check user syntaxes, see {@link addUserSyntax}
 * @param syntaxes
 * @returns the user syntaxes, in order
 * @throws TypeError if a group, a name or a syntax is not valid, or if a syntax cannot be augmented
 */
function userDefinitions(syntaxes) {
    if (syntaxes == null || typeof syntaxes !== "object") {
        throw new TypeError("invalid syntaxes");
    }
    const definitions = [];
    for (const [group, entries] of Object.entries(syntaxes)) {
        const pattern = userGroupKeys.get(group);
        if (pattern === undefined) {
            throw new TypeError(`unsupported syntax group: '${group}'`);
        }
        if (entries == null || typeof entries !== "object") {
            throw new TypeError(`invalid syntaxes of '${group}'`);
        }
        for (const [name, value] of Object.entries(entries)) {
            const key = userKey(group, name);
            if (!pattern.test(key) || key.startsWith("--")) {
                throw new TypeError(`invalid name in '${group}': '${name}'`);
            }
            if (value == null || typeof value !== "object") {
                throw new TypeError(`invalid syntax of '${name}'`);
            }
            const defined = isDefined(group, key);
            if (group === ValidationSyntaxGroupEnum.AtRules) {
                const { syntax, descriptors } = value;
                const node = {};
                if (!defined && syntax == null) {
                    throw new TypeError(`missing syntax of '${name}'`);
                }
                if (defined && syntax != null && parsedPreludes.has(key.slice(1))) {
                    throw new TypeError(`the prelude of '${name}' cannot be augmented`);
                }
                if (syntax != null) {
                    node.syntax = checkSyntax(syntax, key, true);
                }
                if (descriptors != null) {
                    if (typeof descriptors !== "object") {
                        throw new TypeError(`invalid descriptors of '${name}'`);
                    }
                    node.descriptors = {};
                    for (const [descriptor, descriptorSyntax] of Object.entries(descriptors)) {
                        const descriptorKey = lowercase(descriptor);
                        if (!/^-?[a-z][a-z0-9-]*$/.test(descriptorKey)) {
                            throw new TypeError(`invalid descriptor of '${name}': '${descriptor}'`);
                        }
                        // a string, or an object like the descriptors of local-patch.json
                        node.descriptors[descriptorKey] = checkSyntax(descriptorSyntax != null && typeof descriptorSyntax === "object"
                            ? descriptorSyntax.syntax
                            : descriptorSyntax, name + " " + descriptor);
                    }
                }
                definitions.push({ group: group, key, node });
                continue;
            }
            // a pseudo class or a pseudo element has no argument: there is nothing to augment
            if (group === ValidationSyntaxGroupEnum.Selectors && defined && !key.endsWith("()")) {
                throw new TypeError(`a defined pseudo class or pseudo element cannot be augmented: '${name}'`);
            }
            definitions.push({
                group: group,
                key,
                node: { syntax: checkSyntax(value.syntax, name) },
            });
        }
    }
    return definitions;
}

export { addUserSyntax, clearUserSyntax, removeUserSyntax, setUserSyntax };
