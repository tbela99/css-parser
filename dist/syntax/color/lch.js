/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { getColorComponents } from './utils/components.js';
import { getNumber, getAngle } from './color.js';
import { EnumToken, ColorType } from '../../ast/types.js';

/**
 * create a `lch()` token
 */
function lchToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("lch", ColorType.LCH, chi);
}
/**
 * the channels of a `lch()` token, null when one is not a number
 */
function getLCHComponents(arena, token) {
    const components = getColorComponents(arena, token);
    if (components == null) {
        return null;
    }
    for (let i = 0; i < components.length; i++) {
        if (![
            EnumToken.NumberTokenType,
            EnumToken.PercentageTokenType,
            EnumToken.AngleTokenType,
            EnumToken.IdenTokenType,
        ].includes(arena.dataTypes[components[i]])) {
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
    const c = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 150 : 1);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    const h = getAngle(arena, t) * 360;
    // @ts-ignore
    t = components[3];
    // @ts-ignore
    const alpha = t == null ? 1 : getNumber(arena, t);
    return alpha == null ? [l, c, h] : [l, c, h, alpha];
}

export { getLCHComponents, lchToken };
