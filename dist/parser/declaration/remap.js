/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { EnumToken } from '../../ast/types.js';
import { renderValue } from '../../printer/render.js';
import { getConfig } from '../utils/config.js';

/**
 * the configuration of the shorthands
 */
const propertiesConfig = getConfig();
/**
 * the render options used to compare the values
 */
const renderOptions = { minify: true };
/**
 * the settings, by setting and property name
 */
const cache = { remapUnits: new Map(), keepZeroUnit: new Map() };
/**
 * a setting of a property: in `property` for the properties that are not a part of a shorthand, in the definition of
 * the longhand in its mapped shorthand (`map`), or in the definition of its set (`properties`)
 * @param name the property name, lowercase
 * @param setting
 */
function settingOf(name, setting) {
    // @ts-ignore
    const mapped = propertiesConfig.map[name];
    // @ts-ignore
    const set = propertiesConfig.properties[name];
    return (
    // @ts-ignore
    propertiesConfig.property[name]?.[setting] ??
        // @ts-ignore
        (mapped == null ? undefined : propertiesConfig.map[mapped.shorthand]?.properties?.[name]?.[setting]) ??
        // @ts-ignore
        (set == null ? undefined : propertiesConfig.properties[set.shorthand]?.[setting]));
}
/**
 * the token types whose values are the equivalent values of another token type for a property, see
 * {@link SinglePropertyTypeMapping.remapUnits}
 * @param name the property name, lowercase
 */
function remapUnitsOf(name) {
    let units = cache.remapUnits.get(name);
    // null: the property has no mapping
    if (units === undefined) {
        units = settingOf(name, "remapUnits") ?? null;
        cache.remapUnits.set(name, units);
    }
    return units ?? undefined;
}
/**
 * true if a zero of a token type keeps its unit in the value of a property (see
 * {@link SinglePropertyTypeMapping.keepZeroUnit}): `flex-basis: 0%` is not `flex-basis: 0`. the zero of a mapped
 * shorthand keeps its unit when the zero of one of its longhands keeps it: `flex: 1 0%`
 * @param name the property name, lowercase
 * @param type
 */
function keepsZeroUnit(name, type) {
    let types = cache.keepZeroUnit.get(name);
    if (types === undefined) {
        types = new Set();
        const definition = 
        // @ts-ignore
        propertiesConfig.map[name];
        const names = definition?.pattern != null && definition.properties != null
            ? [name, ...Object.keys(definition.properties)]
            : [name];
        for (const property of names) {
            for (const typ of settingOf(property, "keepZeroUnit") ?? []) {
                types.add(EnumToken[typ]);
            }
        }
        cache.keepZeroUnit.set(name, types);
    }
    return types.has(type);
}
/**
 * the remapped values, by token type
 */
const remaps = new WeakMap();
/**
 * replace the values of a property by their equivalent values of another token type when they are not longer (see
 * {@link SinglePropertyTypeMapping.remapUnits}): a percentage is divided by 100, `{"Perc": {"typ": "Number"}}`:
 * `opacity: 50%` is `opacity: .5`, `opacity: 1%` is not `opacity: .01`. the value is kept with `keepValue`: `50%` is
 * `50`.
 * only when the declarations are minified
 * @param arena
 * @param tokens the values of the property
 * @param remapUnits the remapped token types of the property
 */
function remapUnits(arena, tokens, remapUnits) {
    if (remapUnits == null) {
        return;
    }
    let types = remaps.get(remapUnits);
    if (types === undefined) {
        types = new Map();
        for (const [from, to] of Object.entries(remapUnits)) {
            const type = EnumToken[from];
            types.set(type, {
                typ: EnumToken[to.typ],
                divisor: !to.keepValue && type === EnumToken.PercentageTokenType ? 100 : 1,
            });
        }
        remaps.set(remapUnits, types);
    }
    for (const token of tokens) {
        const type = arena.dataTypes[token];
        const remap = types.get(type);
        if (remap === undefined) {
            continue;
        }
        const value = arena.numericValue[token];
        const length = renderValue(arena, token, renderOptions).length;
        arena.resetToken(token, remap.typ, value / remap.divisor);
        // the value is kept when the equivalent value is longer
        if (renderValue(arena, token, renderOptions).length > length) {
            arena.resetToken(token, type, value);
        }
    }
}

export { keepsZeroUnit, remapUnits, remapUnitsOf };
