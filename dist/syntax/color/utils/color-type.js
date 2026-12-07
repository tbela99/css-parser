/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { ColorType } from '../../../ast/types.js';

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
            ? ColorType[arena.resolveString(arena.stringValue[token])
                ?.toUpperCase?.()
                ?.replace?.("-", "_")]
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

export { colorTypeKey, colorTypeName, getColorType };
