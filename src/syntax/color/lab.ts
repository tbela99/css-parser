import type { AstArena } from "../../ast/arena.ts";
import { getColorComponents } from "./utils/components.ts";

import type { Token } from "../../@types/index.d.ts";

import { getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * create a `lab()` token
 */
export function labToken(arena: AstArena, values: number[]): Token | null {
    const chi: Token[] = <Token[]>[
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];

    if (values.length === 4) {
        chi.push(
            arena.createToken(EnumToken.LiteralTokenType, "/"),
            arena.createToken(EnumToken.PercentageTokenType, values[3] * 100),
        );
    }

    return arena.createColor("lab", ColorType.LAB, chi);
}

// L: 0% = 0.0, 100% = 100.0
// for a and b: -100% = -125, 100% = 125

/**
 * the channels of a `lab()` token, null when one is not a number
 */
export function getLABComponents(arena: AstArena, token: Token): number[] | null {
    const components: Token[] | null = getColorComponents(arena, token);

    if (components == null) {
        return null;
    }

    for (let i = 0; i < components.length; i++) {
        if (
            arena.dataTypes[components[i]] !== EnumToken.NumberTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.PercentageTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.AngleTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.IdenTokenType
        ) {
            return null;
        }
    }

    // @ts-ignore
    let t: Token = components[0];

    // @ts-ignore
    const l: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 100 : 1);

    // @ts-ignore
    t = components[1];

    // @ts-ignore
    const a: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);

    // @ts-ignore
    t = components[2];

    // @ts-ignore
    const b: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);

    // @ts-ignore
    t = components[3];

    // @ts-ignore
    const alpha: number = t == null ? 1 : getNumber(arena, t);

    const result: number[] = [l, a, b];

    if (alpha != null && alpha !== 1) {
        result.push(alpha);
    }

    return result;
}
