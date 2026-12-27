import type { PropertiesConfig } from "../../@types/config.d.ts";
import type { SinglePropertyTypeMapping, Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { EnumToken } from "../../ast/types.ts";
import { renderValue } from "../../printer/render.ts";
import { getConfig } from "../utils/config.ts";

/**
 * the configuration of the shorthands
 */
const propertiesConfig: PropertiesConfig = getConfig();
/**
 * the render options used to compare the values
 */
const renderOptions = { minify: true };

/**
 * the configuration of the values converted into other units
 */
type RemapUnits = SinglePropertyTypeMapping["remapUnits"];

/**
 * the settings of a property that change its values (see {@link SinglePropertyTypeMapping})
 */
type Setting = "remapUnits" | "keepZeroUnit";

/**
 * the settings, by setting and property name
 */
const cache: Record<Setting, Map<string, unknown>> = { remapUnits: new Map(), keepZeroUnit: new Map() };

/**
 * a setting of a property: in `property` for the properties that are not a part of a shorthand, in the definition of
 * the longhand in its mapped shorthand (`map`), or in the definition of its set (`properties`)
 * @param name the property name, lowercase
 * @param setting
 */
function settingOf<K extends Setting>(name: string, setting: K): SinglePropertyTypeMapping[K] | undefined {
    // @ts-ignore
    const mapped: { shorthand: string } | undefined = propertiesConfig.map[name];
    // @ts-ignore
    const set: { shorthand: string } | undefined = propertiesConfig.properties[name];

    return (
        // @ts-ignore
        (propertiesConfig.property[name] as SinglePropertyTypeMapping | undefined)?.[setting] ??
        // @ts-ignore
        (mapped == null ? undefined : propertiesConfig.map[mapped.shorthand]?.properties?.[name]?.[setting]) ??
        // @ts-ignore
        (set == null ? undefined : propertiesConfig.properties[set.shorthand]?.[setting])
    );
}

/**
 * the token types whose values are the equivalent values of another token type for a property, see
 * {@link SinglePropertyTypeMapping.remapUnits}
 * @param name the property name, lowercase
 */
export function remapUnitsOf(name: string): RemapUnits | undefined {
    let units: RemapUnits | null | undefined = cache.remapUnits.get(name) as RemapUnits | null | undefined;

    // null: the property has no mapping
    if (units === undefined) {
        units = (settingOf(name, "remapUnits") as RemapUnits | undefined) ?? null;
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
export function keepsZeroUnit(name: string, type: EnumToken): boolean {
    let types: Set<EnumToken> | undefined = cache.keepZeroUnit.get(name) as Set<EnumToken> | undefined;

    if (types === undefined) {
        types = new Set();

        const definition: { pattern?: string; properties?: Record<string, unknown> } | undefined =
            // @ts-ignore
            propertiesConfig.map[name];
        const names: string[] =
            definition?.pattern != null && definition.properties != null
                ? [name, ...Object.keys(definition.properties)]
                : [name];

        for (const property of names) {
            for (const typ of settingOf(property, "keepZeroUnit") ?? []) {
                types.add(EnumToken[typ] as EnumToken);
            }
        }

        cache.keepZeroUnit.set(name, types);
    }

    return types.has(type);
}

/**
 * the remapped values, by token type
 */
const remaps: WeakMap<NonNullable<RemapUnits>, Map<EnumToken, { typ: EnumToken; divisor: number }>> = new WeakMap();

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
export function remapUnits(arena: AstArena, tokens: Iterable<Token>, remapUnits: RemapUnits | undefined): void {
    if (remapUnits == null) {
        return;
    }

    let types: Map<EnumToken, { typ: EnumToken; divisor: number }> | undefined = remaps.get(remapUnits);

    if (types === undefined) {
        types = new Map();

        for (const [from, to] of Object.entries(remapUnits)) {
            const type: EnumToken = EnumToken[from as keyof typeof EnumToken] as EnumToken;

            types.set(type, {
                typ: EnumToken[to!.typ] as EnumToken,
                divisor: !to!.keepValue && type === EnumToken.PercentageTokenType ? 100 : 1,
            });
        }

        remaps.set(remapUnits, types);
    }

    for (const token of tokens) {
        const type: EnumToken = arena.dataTypes[token];
        const remap: { typ: EnumToken; divisor: number } | undefined = types.get(type);

        if (remap === undefined) {
            continue;
        }

        const value: number = arena.numericValue[token];
        const length: number = renderValue(arena, token, renderOptions).length;

        arena.resetToken(token, remap.typ, value / remap.divisor);

        // the value is kept when the equivalent value is longer
        if (renderValue(arena, token, renderOptions).length > length) {
            arena.resetToken(token, type, value);
        }
    }
}
