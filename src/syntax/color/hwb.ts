import type { AstArena } from "../../ast/arena.ts";
import type { Token } from "../../@types/index.d.ts";
import { getColorComponents } from "./utils/components.ts";
import { getAngle, getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * create a `hwb()` token
 */
export function hwbToken(arena: AstArena, values: number[]): Token {
    const chi: Token[] = <Token[]>[
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.PercentageTokenType, values[1]),
        arena.createToken(EnumToken.PercentageTokenType, values[2]),
    ];

    if (values.length === 4) {
        chi.push(
            arena.createToken(EnumToken.LiteralTokenType, "/"),
            arena.createToken(EnumToken.PercentageTokenType, values[3] * 100),
        );
    }

    return arena.createColor("hwb", ColorType.HWB, chi);
}

/**
 * the channels of a `hwb()` token, null when its arguments are not known
 */
export function hwbvalues(
    arena: AstArena,
    token: Token,
): { h: number; w: number; b: number; a?: number | null } | null {
    const components: Token[] | null = getColorComponents(arena, token);

    if (components == null) {
        return null;
    }

    let t: Token;

    // @ts-ignore
    let h: number = getAngle(arena, components[0]) * 360;

    // @ts-ignore
    t = components[1];
    // @ts-ignore
    let w: number = getNumber(arena, t);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    let b: number = getNumber(arena, t);

    if (arena.dataTypes[components[1]] === EnumToken.PercentageTokenType) {
        w *= 100;
    }

    if (arena.dataTypes[components[2]] === EnumToken.PercentageTokenType) {
        b *= 100;
    }

    let a = null;

    if (components.length === 4) {
        // @ts-ignore
        t = components[3];

        // @ts-ignore
        a = getNumber(arena, t);
    }

    return a == null ? { h, w, b } : { h, w, b, a };
}

/**
 * convert srgb channels to hwb
 */
export function srgb2hwb(r: number, g: number, b: number, a: number | null = null): number[] {
    // 1. Clamp inputs to the standard web-safe sRGB gamut [0.0, 1.0]
    const rClamp = Math.min(1, Math.max(0, r));
    const gClamp = Math.min(1, Math.max(0, g));
    const bClamp = Math.min(1, Math.max(0, b));

    const cMax = Math.max(rClamp, gClamp, bClamp);
    const cMin = Math.min(rClamp, gClamp, bClamp);
    const delta = cMax - cMin;

    // 2. Whiteness and Blackness calculations
    const w = cMin;
    const bl = 1 - cMax;

    // 3. Calculate Hue
    let h = 0;
    if (delta !== 0) {
        if (cMax === rClamp) {
            h = 60 * (((gClamp - bClamp) / delta) % 6);
        } else if (cMax === gClamp) {
            h = 60 * ((bClamp - rClamp) / delta + 2);
        } else if (cMax === bClamp) {
            h = 60 * ((rClamp - gClamp) / delta + 4);
        }

        if (h < 0) {
            h += 360;
        }
    }

    const result: number[] = [h, w * 100, bl * 100];

    if (a != null) {
        result.push(a);
    }

    return result;
}
