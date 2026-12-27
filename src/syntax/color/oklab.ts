import { getColorComponents } from "./utils/components.ts";
import type { AstArena } from "../../ast/arena.ts";

import type { Token } from "../../@types/index.d.ts";
import { getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";
import { colorRange } from "../constants.ts";

/**
 * create an `oklab()` token
 */
export function oklabToken(arena: AstArena, values: number[]): Token | null {
    const chi: Token[] = <Token[]>[
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];

    if (values.length === 4 && values[3] !== 1) {
        chi.push(
            arena.createToken(EnumToken.LiteralTokenType, "/"),
            arena.createToken(EnumToken.PercentageTokenType, values[3] * 100),
        );
    }

    return arena.createColor("oklab", ColorType.OKLAB, chi);
}

/**
 * the channels of an `oklab()` token, null when one is not a number
 */
export function getOKLABComponents(arena: AstArena, token: Token): number[] | null {
    const components: Token[] | null = getColorComponents(arena, token);

    if (components == null || components.length < 3) {
        return null;
    }

    // @ts-ignore
    let t: Token = components[0];

    // @ts-ignore
    const l: number = getNumber(arena, t);

    // @ts-ignore
    t = components[1];

    // @ts-ignore
    const a: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);

    // @ts-ignore
    t = components[2];

    // @ts-ignore
    const b: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);

    // @ts-ignore
    let alpha: number | null = null;

    if (components.length > 3) {
        alpha = getNumber(arena, components[3]);
    }

    const rgb: number[] = [l, a, b];

    if (alpha !== 1 && alpha != null) {
        rgb.push(alpha);
    }

    return rgb;
}
