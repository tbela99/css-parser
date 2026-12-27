import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { getColorComponents } from "./utils/components.ts";
import { getAngle, getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * create a `lch()` token
 */
export function lchToken(arena: AstArena, values: number[]): Token | null {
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

    return arena.createColor("lch", ColorType.LCH, chi);
}

/**
 * the channels of a `lch()` token, null when one is not a number
 */
export function getLCHComponents(arena: AstArena, token: Token): number[] | null {
    const components: Token[] | null = getColorComponents(arena, token);

    if (components == null) {
        return null;
    }

    for (let i = 0; i < components.length; i++) {
        if (
            ![
                EnumToken.NumberTokenType,
                EnumToken.PercentageTokenType,
                EnumToken.AngleTokenType,
                EnumToken.IdenTokenType,
            ].includes(arena.dataTypes[components[i]])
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
    const c: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 150 : 1);

    // @ts-ignore
    t = components[2];

    // @ts-ignore
    const h: number = getAngle(arena, t) * 360;

    // @ts-ignore
    t = components[3];

    // @ts-ignore
    const alpha: number = t == null ? 1 : getNumber(arena, t);

    return alpha == null ? [l, c, h] : [l, c, h, alpha];
}
