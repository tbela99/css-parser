/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { EnumToken, ColorType } from '../../ast/types.js';

/**
 * convert srgb channels to cmyk
 */
function srgb2cmykvalues(r, g, b, a = null) {
    const k = 1 - Math.max(r, g, b);
    const div = 1 - k;
    const c = k === 1 ? 0 : (1 - r - k) / div;
    const m = k === 1 ? 0 : (1 - g - k) / div;
    const y = k === 1 ? 0 : (1 - b - k) / div;
    const result = [c, m, y, k];
    if (a != null && a < 1) {
        result.push(a);
    }
    return result;
}
/**
 * create a `device-cmyk()` token
 */
function cmyktoken(arena, values) {
    const chi = [];
    for (let index = 0; index < values.length; index++) {
        if (index === 4) {
            chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"));
        }
        chi.push(arena.createToken(EnumToken.PercentageTokenType, values[index] * 100));
    }
    return arena.createColor("device-cmyk", ColorType.DEVICE_CMYK, chi);
}

export { cmyktoken, srgb2cmykvalues };
