/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { lowercase } from '../../parser/utils/text.js';
import { ColorType } from '../../ast/types.js';
import { COLORS_NAMES, NAMES_COLORS } from '../constants.js';

/**
 * the short form of a hex color: `#ff0000` is `#f00`
 */
function reduceHexValue(value) {
    if (value[0] !== "#") {
        value = COLORS_NAMES[lowercase(value)] ?? value;
    }
    const named_color = NAMES_COLORS[expandHexValue(value)];
    if (value.length === 7) {
        if (value[1] === value[2] && value[3] === value[4] && value[5] === value[6]) {
            value = `#${value[1]}${value[3]}${value[5]}`;
        }
    }
    else if (value.length === 9) {
        if (value[1] === value[2] && value[3] === value[4] && value[5] === value[6] && value[7] === value[8]) {
            value = `#${value[1]}${value[3]}${value[5]}${value[7] === "f" ? "" : value[7]}`;
        }
        if (value.endsWith("ff")) {
            value = value.slice(0, -2);
        }
    }
    return named_color != null && named_color.length <= value.length ? named_color : value;
}
/**
 * the long form of a hex color: `#f00` is `#ff0000`
 */
function expandHexValue(value) {
    if (value.length === 4) {
        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
    }
    if (value.length === 5) {
        return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}${value[4]}${value[4]}`;
    }
    return value;
}
/**
 * create a hex color token
 */
function hexToken(arena, value) {
    value = reduceHexValue(value);
    return arena.createColor(value, value[0] === "#" ? ColorType.HEX : ColorType.LIT);
}

export { expandHexValue, hexToken, reduceHexValue };
