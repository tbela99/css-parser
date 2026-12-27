import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";

import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * create a `hsl()` token
 */
export function hslToken(arena: AstArena, values: number[]): Token {
    if (values[1] === 0) {
        values[0] = 0;
    }

    if (values[2] === 1 || values[2] === 0) {
        values[0] = 0;
        values[1] = 0;
    }

    const chi: Token[] = <Token[]>[
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.PercentageTokenType, values[1]),
        arena.createToken(EnumToken.PercentageTokenType, values[2]),
    ];

    if (values.length === 4 && values[3] !== 1) {
        chi.push(
            arena.createToken(EnumToken.LiteralTokenType, "/"),
            arena.createToken(EnumToken.PercentageTokenType, values[3] * 100),
        );
    }

    return arena.createColor("hsl", ColorType.HSL, chi);
}

/**
 * convert srgb channels to hsl
 */
export function srgb2hslvalues(r: number, g: number, b: number, a: number | null = null): number[] {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    const l = (max + min) / 2;

    let h = 0;
    let s = 0;

    if (delta !== 0) {
        s = delta / (1 - Math.abs(2 * l - 1));

        switch (max) {
            case r:
                h = 60 * (((g - b) / delta) % 6);
                break;
            case g:
                h = 60 * ((b - r) / delta + 2);
                break;
            case b:
                h = 60 * ((r - g) / delta + 4);
                break;
        }
    }

    h = ((h % 360) + 360) % 360;

    const hsl: number[] = [h, s * 100, l * 100];

    if (a != null && a < 1) {
        // @ts-ignore
        return hsl.concat([<number>a]);
    }

    // @ts-ignore
    return hsl;
}
