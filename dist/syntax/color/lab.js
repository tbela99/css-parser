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
 * create a `lab()` token
 */
function labToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("lab", ColorType.LAB, chi);
}
// L: 0% = 0.0, 100% = 100.0
// for a and b: -100% = -125, 100% = 125
/**
 * the channels of a `lab()` token, null when one is not a number
 */
function getLABComponents(arena, token) {
    const components = getColorComponents(arena, token);
    if (components == null) {
        return null;
    }
    for (let i = 0; i < components.length; i++) {
        if (arena.dataTypes[components[i]] !== EnumToken.NumberTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.PercentageTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.AngleTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.IdenTokenType) {
            return null;
        }
    }
    // @ts-ignore
    let t = components[0];
    // @ts-ignore
    const l = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 100 : 1);
    // @ts-ignore
    t = components[1];
    // @ts-ignore
    const a = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    const b = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);
    // @ts-ignore
    t = components[3];
    // @ts-ignore
    const alpha = t == null ? 1 : getNumber(arena, t);
    const result = [l, a, b];
    if (alpha != null && alpha !== 1) {
        result.push(alpha);
    }
    return result;
}

export { getLABComponents, labToken };
