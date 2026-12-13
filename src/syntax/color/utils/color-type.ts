import type { Token } from "../../../@types/index.d.ts";
import type { AstArena } from "../../../ast/arena.ts";
import { ColorType, EnumToken } from "../../../ast/types.ts";
import { hdrColorTypes } from "../../constants.ts";

/**
 * Return the color type of the color components
 * @param arena
 * @param color
 */
export function getColorType(arena: AstArena, color: Token): ColorType | null {
    if (arena.colorType[color] === ColorType.COLOR_MIX || arena.resolveString(arena.unit[color]) === "rel") {
        const token: Token | null = arena.getTokenAt(color, 2);

        if (token == null) {
            return null;
        }

        return arena.colorType[color] === ColorType.COLOR_MIX
            ? colorTypeOf(arena.resolveString(arena.stringValue[token]))
            : getColorType(arena, token);
    }

    return arena.colorType[color];
}

/**
 * lowercase names of the color types, by color type, see {@link colorTypeKey}
 */
const colorTypeKeys: string[] = [];

/**
 * css names of the color types, by color type, see {@link colorTypeName}
 */
const colorTypeNames: string[] = [];

/**
 * the lowercase name of a color type, like `ColorType[type].toLowerCase()`: `prophoto_rgb`. the name is created once
 * @param type
 */
export function colorTypeKey(type: ColorType): string {
    return (colorTypeKeys[type] ??= ColorType[type].toLowerCase());
}

/**
 * the css name of a color type, like `ColorType[type].toLowerCase().replaceAll("_", "-")`: `prophoto-rgb`. the name
 * is created once
 * @param type
 */
export function colorTypeName(type: ColorType): string {
    return (colorTypeNames[type] ??= colorTypeKey(type).replaceAll("_", "-"));
}

/**
 * the color types, by css name, see {@link colorTypeOf}
 */
const colorTypesByName: Map<string, ColorType | null> = new Map();

/**
 * the color type of a css name, the inverse of {@link colorTypeName}: `display-p3-linear` is
 * `ColorType.DISPLAY_P3_LINEAR`, `jzazbz` is `ColorType.JZAZBZ`. the name is case-insensitive. null if the name is
 * not the name of a color type
 * @param name
 */
export function colorTypeOf(name: string): ColorType | null {
    let type: ColorType | null | undefined = colorTypesByName.get(name);

    if (type === undefined) {
        const value: unknown = ColorType[name.toUpperCase().replaceAll("-", "_") as keyof typeof ColorType];

        type = typeof value === "number" ? (value as ColorType) : null;
        colorTypesByName.set(name, type);
    }

    return type;
}

/**
 * true if a token is an hdr color: `jzazbz()`, `jzczhz()`, `ictcp()`, `color(rec2100-pq …)`, `color(rec2100-hlg …)`,
 * `color(rec2100-linear …)`, see {@link hdrColorTypes}, or a `color-mix()` that mixes an hdr color:
 * `color-mix(in xyz-d65, jzazbz(.2 .01 -.02), red)`
 * @param arena
 * @param token
 */
export function isHdrColor(arena: AstArena, token: Token): boolean {
    if (arena.dataTypes[token] !== EnumToken.ColorTokenType) {
        return false;
    }

    if (hdrColorTypes.has(arena.colorType[token])) {
        return true;
    }

    if (arena.colorType[token] === ColorType.COLOR_MIX) {
        for (let child: Token = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
            if (isHdrColor(arena, child)) {
                return true;
            }
        }

        return false;
    }

    if (arena.colorType[token] !== ColorType.COLOR) {
        return false;
    }

    // the color space of `color()`: the first argument, the third of a relative color (`color(from red rec2100-pq r g
    // b)`)
    let space: Token = arena.firstToken[token];
    let index: number = 0;

    for (; space !== 0; space = arena.nextSibling[space]) {
        if (
            arena.dataTypes[space] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[space] === EnumToken.CommentTokenType
        ) {
            continue;
        }

        if (
            index === 0 &&
            arena.dataTypes[space] === EnumToken.IdenTokenType &&
            arena.resolveString(arena.lowerStringId(arena.stringValue[space])) === "from"
        ) {
            index = -2;
        }

        if (index++ === 0) {
            break;
        }
    }

    if (space === 0 || arena.dataTypes[space] !== EnumToken.IdenTokenType) {
        return false;
    }

    const type: ColorType | null = colorTypeOf(arena.resolveString(arena.stringValue[space]));

    return type != null && hdrColorTypes.has(type);
}

/**
 * replace the color space `xyz-d65` of a `color()` or a `color-mix()` with its alias `xyz`: `color(xyz-d65 .1 .2 .3)`
 * is `color(xyz .1 .2 .3)`, `color-mix(in xyz-d65, red, blue)` is `color-mix(in xyz, red, blue)`. the other identifiers
 * of their arguments are not `xyz-d65` (from, in, the channel keywords, the hue interpolation method)
 * @param arena
 * @param token a color function
 */
export function aliasColorSpace(arena: AstArena, token: Token): void {
    for (let arg: Token = arena.firstToken[token]; arg !== 0; arg = arena.nextSibling[arg]) {
        if (
            arena.dataTypes[arg] === EnumToken.IdenTokenType &&
            arena.resolveString(arena.lowerStringId(arena.stringValue[arg])) === "xyz-d65"
        ) {
            arena.stringValue[arg] = arena.internString("xyz");
            return;
        }
    }
}
