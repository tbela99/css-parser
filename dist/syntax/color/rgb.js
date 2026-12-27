/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { minmax } from './color.js';
import { EnumToken, ColorType } from '../../ast/types.js';
import { toPrecisionValue } from '../syntax.js';

/**
 * an srgb channel to 0 - 255. the value is rounded to `colorPrecision` decimals on the 0 - 255 scale before it is
 * rounded to an integer: the precision loss of the conversions is removed (`color(display-p3 .5 .5 .5)` is
 * 127.49999999999998, not 127.5) while 127.499992 stays 127
 * @param value
 */
function srgb2rgb(value) {
    return minmax(Math.round(toPrecisionValue(value * 255)), 0, 255);
}
/**
 * create a `rgb()` token
 */
function rgb2RgbToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("rgb", ColorType.RGB, chi);
}

export { rgb2RgbToken, srgb2rgb };
