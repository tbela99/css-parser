import type { Token } from "../../@types/token.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

/**
 * convert srgb channels to cmyk
 */
export function srgb2cmykvalues(r: number, g: number, b: number, a: number | null = null): number[] {
    const k: number = 1 - Math.max(r, g, b);
    const div: number = 1 - k;
    const c: number = k === 1 ? 0 : (1 - r - k) / div;
    const m: number = k === 1 ? 0 : (1 - g - k) / div;
    const y: number = k === 1 ? 0 : (1 - b - k) / div;

    const result: number[] = [c, m, y, k];
    if (a != null && a < 1) {
        result.push(a);
    }

    return result;
}

/**
 * create a `device-cmyk()` token
 */
export function cmyktoken(arena: AstArena, values: number[]): Token {
    const chi: Token[] = [];

    for (let index = 0; index < values.length; index++) {
        if (index === 4) {
            chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"));
        }

        chi.push(arena.createToken(EnumToken.PercentageTokenType, values[index] * 100));
    }

    return arena.createColor("device-cmyk", ColorType.DEVICE_CMYK, chi);
}
