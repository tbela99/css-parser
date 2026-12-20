import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { getColorComponents } from "./utils/components.ts";
import { getAngle, getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * create an `oklch()` token
 */
export function oklchToken(arena: AstArena, values: number[]): Token | null {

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

    return arena.createColor("oklch", ColorType.OKLCH, chi);
}

/**
 * the channels of an `oklch()` token, null when one is not a number
 */
export function getOKLCHComponents(arena: AstArena, token: Token): number[] | null {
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
            return [];
        }
    }

    // @ts-ignore
    let t: Token = components[0];

    // @ts-ignore
    const l: number = getNumber(arena, t);

    // @ts-ignore
    t = components[1];

    // @ts-ignore
    const c: number = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 0.4 : 1);

    // @ts-ignore
    t = components[2];

    // @ts-ignore
    const h: number = getAngle(arena, t) * 360;

    // @ts-ignore
    t = components[3];

    const alpha: number =
        t == null || (arena.dataTypes[t] === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[t]) === "none")
            ? 1
            : getNumber(arena, t);

    return [l, c, h, alpha];
}
