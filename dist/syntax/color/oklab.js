/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { getColorComponents } from './utils/components.js';
import { getNumber } from './color.js';
import { EnumToken, ColorType } from '../../ast/types.js';

/**
 * create an `oklab()` token
 */
function oklabToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4 && values[3] !== 1) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("oklab", ColorType.OKLAB, chi);
}
/**
 * the channels of an `oklab()` token, null when one is not a number
 */
function getOKLABComponents(arena, token) {
    const components = getColorComponents(arena, token);
    if (components == null || components.length < 3) {
        return null;
    }
    // @ts-ignore
    let t = components[0];
    // @ts-ignore
    const l = getNumber(arena, t);
    // @ts-ignore
    t = components[1];
    // @ts-ignore
    const a = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    const b = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);
    // @ts-ignore
    let alpha = null;
    if (components.length > 3) {
        alpha = getNumber(arena, components[3]);
    }
    const rgb = [l, a, b];
    if (alpha !== 1 && alpha != null) {
        rgb.push(alpha);
    }
    return rgb;
}

export { getOKLABComponents, oklabToken };
