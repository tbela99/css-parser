/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { EnumToken, ColorType } from '../../../ast/types.js';
import { hdrColorTypes } from '../../constants.js';

/**
 * Return the color type of the color components
 * @param arena
 * @param color
 */
function getColorType(arena, color) {
    if (arena.colorType[color] === ColorType.COLOR_MIX || arena.resolveString(arena.unit[color]) === "rel") {
        const token = arena.getTokenAt(color, 2);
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
const colorTypeKeys = [];
/**
 * css names of the color types, by color type, see {@link colorTypeName}
 */
const colorTypeNames = [];
/**
 * the lowercase name of a color type, like `ColorType[type].toLowerCase()`: `prophoto_rgb`. the name is created once
 * @param type
 */
function colorTypeKey(type) {
    return (colorTypeKeys[type] ??= ColorType[type].toLowerCase());
}
/**
 * the css name of a color type, like `ColorType[type].toLowerCase().replaceAll("_", "-")`: `prophoto-rgb`. the name
 * is created once
 * @param type
 */
function colorTypeName(type) {
    return (colorTypeNames[type] ??= colorTypeKey(type).replaceAll("_", "-"));
}
/**
 * the color types, by css name, see {@link colorTypeOf}
 */
const colorTypesByName = new Map();
/**
 * the color type of a css name, the inverse of {@link colorTypeName}: `display-p3-linear` is
 * `ColorType.DISPLAY_P3_LINEAR`, `jzazbz` is `ColorType.JZAZBZ`. the name is case-insensitive. null if the name is
 * not the name of a color type
 * @param name
 */
function colorTypeOf(name) {
    let type = colorTypesByName.get(name);
    if (type === undefined) {
        const value = ColorType[name.toUpperCase().replaceAll("-", "_")];
        type = typeof value === "number" ? value : null;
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
function isHdrColor(arena, token) {
    if (arena.dataTypes[token] !== EnumToken.ColorTokenType) {
        return false;
    }
    if (hdrColorTypes.has(arena.colorType[token])) {
        return true;
    }
    if (arena.colorType[token] === ColorType.COLOR_MIX) {
        for (let child = arena.firstToken[token]; child !== 0; child = arena.nextSibling[child]) {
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
    let space = arena.firstToken[token];
    let index = 0;
    for (; space !== 0; space = arena.nextSibling[space]) {
        if (arena.dataTypes[space] === EnumToken.WhitespaceTokenType ||
            arena.dataTypes[space] === EnumToken.CommentTokenType) {
            continue;
        }
        if (index === 0 &&
            arena.dataTypes[space] === EnumToken.IdenTokenType &&
            arena.resolveString(arena.lowerStringId(arena.stringValue[space])) === "from") {
            index = -2;
        }
        if (index++ === 0) {
            break;
        }
    }
    if (space === 0 || arena.dataTypes[space] !== EnumToken.IdenTokenType) {
        return false;
    }
    const type = colorTypeOf(arena.resolveString(arena.stringValue[space]));
    return type != null && hdrColorTypes.has(type);
}
/**
 * replace the color space `xyz-d65` of a `color()` or a `color-mix()` with its alias `xyz`: `color(xyz-d65 .1 .2 .3)`
 * is `color(xyz .1 .2 .3)`, `color-mix(in xyz-d65, red, blue)` is `color-mix(in xyz, red, blue)`. the other identifiers
 * of their arguments are not `xyz-d65` (from, in, the channel keywords, the hue interpolation method)
 * @param arena
 * @param token a color function
 */
function aliasColorSpace(arena, token) {
    for (let arg = arena.firstToken[token]; arg !== 0; arg = arena.nextSibling[arg]) {
        if (arena.dataTypes[arg] === EnumToken.IdenTokenType &&
            arena.resolveString(arena.lowerStringId(arena.stringValue[arg])) === "xyz-d65") {
            arena.stringValue[arg] = arena.internString("xyz");
            return;
        }
    }
}

export { aliasColorSpace, colorTypeKey, colorTypeName, colorTypeOf, getColorType, isHdrColor };
