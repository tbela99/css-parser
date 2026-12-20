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
 * create an `oklch()` token
 */
function oklchToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("oklch", ColorType.OKLCH, chi);
}
/**
 * the channels of an `oklch()` token, null when one is not a number
 */
function getOKLCHComponents(arena, token) {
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
            return [];
        }
    }
    // @ts-ignore
    let t = components[0];
    // @ts-ignore
    const l = getNumber(arena, t);
    // @ts-ignore
    t = components[1];
    // @ts-ignore
    const c = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    const h = getAngle(arena, t) * 360;
    // @ts-ignore
    t = components[3];
    const alpha = t == null || (arena.dataTypes[t] === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[t]) === "none")
        ? 1
        : getNumber(arena, t);
    return [l, c, h, alpha];
}

export { getOKLCHComponents, oklchToken };
