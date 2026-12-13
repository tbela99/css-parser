/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { equalsIgnoreCase } from '../../../parser/utils/text.js';
import { getColorComponents } from './components.js';
import { predefinedRgbColorSpaces } from '../../constants.js';

/**
 * Return the color space of the color
 * @param arena
 * @param color
 * @returns
 */
function getColorSpace(arena, color) {
    let name;
    const components = getColorComponents(arena, color);
    if (components == null || components.length < 3) {
        return null;
    }
    if (equalsIgnoreCase("color", arena.resolveString(arena.stringValue[color]))) {
        if (equalsIgnoreCase("from", arena.resolveString(arena.stringValue[components[0]]))) {
            name = arena.resolveString(arena.stringValue[components[2]]);
        }
        else {
            name = arena.resolveString(arena.stringValue[components[0]]);
        }
    }
    else if (equalsIgnoreCase("color-mix", arena.resolveString(arena.stringValue[color]))) {
        if (equalsIgnoreCase("in", arena.resolveString(arena.stringValue[components[0]]))) {
            name = arena.resolveString(arena.stringValue[components[1]]);
        }
        else {
            return "oklab";
        }
    }
    else {
        name = arena.resolveString(arena.stringValue[color]);
    }
    return name === "device-cmyk"
        ? "cmyk"
        : name.startsWith("xyz")
            ? "xyz"
            : ["rgb", ...predefinedRgbColorSpaces].some((t) => equalsIgnoreCase(t, name))
                ? "rgb"
                : name.slice(-3);
}

export { getColorSpace };
