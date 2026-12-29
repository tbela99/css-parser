/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.8.0
	License: MIT
 */
import { lowercase } from '../parser/utils/text.js';
import { addUserMediaFeature, removeUserMediaFeature, clearUserMediaFeatures } from '../validation/config.js';
import { MediaFeatureType } from '../validation/parser/typedef.js';

// the user media features: new media features, and augmented media features of the library
/**
 * the types of media features that are compared in a range context: they have `min-` and `max-` prefixed names
 */
const rangeTypes = new Set([
    MediaFeatureType.LengthType,
    MediaFeatureType.IntergerType,
    MediaFeatureType.NumberType,
    MediaFeatureType.RatioType,
    MediaFeatureType.ResolutionType,
]);
/**
 * the media feature types, by value: `"length"`, `"keyword"`
 */
const mediaFeatureTypes = new Set(Object.values(MediaFeatureType));
/**
 * the definitions of the `min-` and `max-` prefixed names of the user media features, by name of the media feature:
 * they are removed with it, see {@link removeMediaFeature}
 */
const prefixedDefinitions = new Map();
/**
 * Define a media feature, or augment a media feature of the library. the media features of the library are never
 * changed:
 *
 * - a name that is not defined gets the definition: `(--x)` is a custom media query, a media feature has another name
 * - a media feature that is defined keeps its definition, it is matched first. the user definition is matched when it
 *   does not match: a keyword added to `scan` is valid, the keywords of `scan` are still valid
 *
 * a media feature of a range type (`length`, `integer`, `number`, `ratio`, `resolution`) is compared in a range context
 * (`(foo > 1px)`), its `min-` and `max-` prefixed names are defined too (`(min-foo: 1px)`), unless `prefixes` is false.
 * a name can be defined more than once: each definition is matched in turn. the definitions are global, they apply to
 * the parses that follow
 *
 * ```ts
 * import {defineMediaFeature, MediaFeatureType, transform} from '@tbela99/css-parser';
 *
 * // a new media feature, and its min-foldable-width and max-foldable-width names
 * defineMediaFeature(`foldable-width`, {type: MediaFeatureType.LengthType, range: {min: 0}});
 * // a keyword added to scan
 * defineMediaFeature(`scan`, {type: MediaFeatureType.KeywordType, values: [`fast`]});
 *
 * const result = await transform(`
 * @media (foldable-width >= 600px) and (scan: fast) {
 *     .a {
 *         color: red;
 *     }
 * }`, {validation: true});
 *
 * console.log(result.errors.length); // 0
 * ```
 *
 * @param name the name of the media feature, without the parentheses
 * @param feature its type, its keywords and its range
 * @throws TypeError when the name is not an identifier or is a custom media query (`--name`), or when the definition is
 * not valid: an unknown type, a keyword feature without keywords, a range of a type that is not numeric
 */
function defineMediaFeature(name, feature) {
    const lower = checkName(name);
    const definition = checkFeature(lower, feature);
    addUserMediaFeature(lower, definition);
    if (rangeTypes.has(definition.type) && feature.prefixes !== false) {
        const prefixed = prefixedDefinitions.get(lower) ?? [];
        for (const prefix of ["min-", "max-"]) {
            // a copy: each definition is removed by identity
            const copy = { ...definition };
            addUserMediaFeature(prefix + lower, copy);
            prefixed.push([prefix + lower, copy]);
        }
        prefixedDefinitions.set(lower, prefixed);
    }
}
/**
 * Remove the user definitions of a media feature, see {@link defineMediaFeature}: the `min-` and `max-` prefixed names
 * it defined are removed too. the media features of the library are not removed: a media feature that was augmented
 * keeps its definition
 *
 * ```ts
 * import {defineMediaFeature, removeMediaFeature, MediaFeatureType} from '@tbela99/css-parser';
 *
 * defineMediaFeature(`foldable-width`, {type: MediaFeatureType.LengthType});
 *
 * console.log(removeMediaFeature(`foldable-width`)); // 1
 * console.log(removeMediaFeature(`width`)); // 0: width is a media feature of the library
 * ```
 *
 * @param name the name of the media feature
 * @returns the number of user definitions of the name that are removed
 */
function removeMediaFeature(name) {
    const lower = lowercase(name);
    for (const [prefixed, definition] of prefixedDefinitions.get(lower) ?? []) {
        removeUserMediaFeature(prefixed, definition);
    }
    prefixedDefinitions.delete(lower);
    return removeUserMediaFeature(lower);
}
/**
 * remove all the user media features, see {@link clearUserSyntax}
 * @returns the number of media features defined by `defineMediaFeature()` that are removed: their `min-` and `max-`
 * prefixed names are not counted
 *
 * @internal
 */
function clearMediaFeatures() {
    let prefixed = 0;
    for (const definitions of prefixedDefinitions.values()) {
        prefixed += definitions.length;
    }
    prefixedDefinitions.clear();
    return clearUserMediaFeatures() - prefixed;
}
/**
 * the lowercase name of a media feature
 * @param name
 * @throws TypeError when it is not an identifier or is a custom media query
 */
function checkName(name) {
    if (typeof name !== "string" ||
        name.startsWith("--") ||
        !/^-?(?:[a-zA-Z_\u0080-\uffff]|\\[^\n])(?:[\w\u0080-\uffff-]|\\[^\n])*$/.test(name)) {
        throw new TypeError(`invalid media feature name: '${name}'`);
    }
    return lowercase(name);
}
/**
 * the definition of a user media feature, in the format of the validation data
 * @param name the lowercase name, for the error messages
 * @param feature
 * @throws TypeError when the definition is not valid
 */
function checkFeature(name, feature) {
    if (feature == null || typeof feature !== "object" || !mediaFeatureTypes.has(feature.type)) {
        throw new TypeError(`invalid media feature type: '${name}'`);
    }
    const type = feature.type;
    const definition = { type, category: "user" };
    if (type === MediaFeatureType.KeywordType) {
        if (!Array.isArray(feature.values) ||
            feature.values.length === 0 ||
            feature.values.some((value) => typeof value !== "string" || !/^-?[a-zA-Z_][\w-]*$/.test(value))) {
            throw new TypeError(`a keyword media feature needs keywords: '${name}'`);
        }
        definition.values = feature.values.map((value) => lowercase(value));
    }
    else if (type === MediaFeatureType.BooleanType) {
        // the values of a boolean media feature are implied: 0 and 1 are dropped, other values are rejected
        if (feature.values != null &&
            !(Array.isArray(feature.values) &&
                feature.values.length === 2 &&
                feature.values.includes(0) &&
                feature.values.includes(1))) {
            throw new TypeError(`the values of a boolean media feature are 0 and 1: '${name}'`);
        }
    }
    else if (feature.values != null) {
        throw new TypeError(`only a keyword media feature has keywords: '${name}'`);
    }
    if (feature.range != null) {
        const { min, max } = feature.range;
        if (!rangeTypes.has(type) ||
            (min != null && typeof min !== "number") ||
            (max != null && typeof max !== "number") ||
            (min != null && max != null && min > max)) {
            throw new TypeError(`invalid media feature range: '${name}'`);
        }
        // the bounds are included. a missing minimum is no lower bound
        const range = { min: min ?? -Infinity };
        if (max != null) {
            range.max = max;
        }
        definition.range = range;
    }
    return definition;
}

export { clearMediaFeatures, defineMediaFeature, removeMediaFeature };
