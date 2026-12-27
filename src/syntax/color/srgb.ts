// from https://www.w3.org/TR/css-color-4/#color-conversion-code
// srgb-linear -> srgb
// 0 <= r, g, b <= 1
import { getColorComponents } from "./utils/components.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { Token } from "../../@types/index.d.ts";
import { getAngle, getNumber } from "./color.ts";
import { ColorType, EnumToken } from "../../ast/types.ts";

import { expandHexValue } from "./hex.ts";

import { COLORS_NAMES } from "../constants.ts";

/**
 * the srgb channels of a `rgb()` token, null when one is not a number
 */
export function rgb2srgb(arena: AstArena, token: Token): number[] | null {
    return (
        getColorComponents(arena, token)?.map?.((t: Token, index: number): number =>
            index === 3
                ? arena.dataTypes[t] === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[t]) === "none"
                    ? 1
                    : getNumber(arena, t)
                : ((arena.dataTypes[t] === EnumToken.PercentageTokenType ? 255 : 1) *
                      getNumber(arena, t)) /
                  255,
        ) ?? null
    );
}

// export function rgbvalues2srgbvalues(r: number, g: number, b: number, a: number | null = null): number[] | null {
//     const result = [r / 255, g / 255, b / 255];
//
//     if (a != null && a != 1) {
//         result.push(a);
//     }
//
//     return result;
// }

/**
 * the srgb channels of a hex color or a named color
 */
export function hex2srgbvalues(arena: AstArena, token: Token): number[] {
    const value: string = expandHexValue(
        arena.colorType[token] === ColorType.LIT
            ? COLORS_NAMES[arena.resolveString(arena.lowerStringId(arena.stringValue[token]))]
            : arena.resolveString(arena.stringValue[token]),
    );
    const rgb: number[] = [];

    for (let i = 1; i < value.length; i += 2) {
        rgb.push(parseInt(value.slice(i, i + 2), 16) / 255);
    }

    if (rgb.length === 4) {
        rgb[3] = +rgb[3].toFixed(2);
    }

    return rgb;
}

/**
 * convert hwb to sRGB
 */
export function hwb2srgb(
    h: number,
    w: number,
    b: number,
    alpha?: number,
): [number, number, number] | [number, number, number, number] {
    const wNorm = w / 100;
    const bNorm = b / 100;

    if (wNorm + bNorm >= 1) {
        const gray = wNorm / (wNorm + bNorm);
        return [Math.round(gray * 10000) / 10000, Math.round(gray * 10000) / 10000, Math.round(gray * 10000) / 10000];
    }

    // the hue is an angle: -120deg and 600deg are 240deg
    const hPrime = (((h % 360) + 360) % 360) / 60;
    const x = 1 - Math.abs((hPrime % 2) - 1);

    let rChroma = 0;
    let gChroma = 0;
    let bChroma = 0;

    if (hPrime >= 0 && hPrime < 1) {
        [rChroma, gChroma, bChroma] = [1, x, 0];
    } else if (hPrime >= 1 && hPrime < 2) {
        [rChroma, gChroma, bChroma] = [x, 1, 0];
    } else if (hPrime >= 2 && hPrime < 3) {
        [rChroma, gChroma, bChroma] = [0, 1, x];
    } else if (hPrime >= 3 && hPrime < 4) {
        [rChroma, gChroma, bChroma] = [0, x, 1];
    } else if (hPrime >= 4 && hPrime < 5) {
        [rChroma, gChroma, bChroma] = [x, 0, 1];
    } else if (hPrime >= 5 && hPrime <= 6) {
        [rChroma, gChroma, bChroma] = [1, 0, x];
    }

    const factor = 1 - wNorm - bNorm;

    const srgb = [rChroma * factor + wNorm, gChroma * factor + wNorm, bChroma * factor + wNorm];

    if (alpha != null && alpha !== 1) {
        srgb.push(alpha);
    }

    return srgb as [number, number, number] | [number, number, number, number];
}

/**
 * the channels of a `hsl()` token, null when one is not a number
 */
export function hslvalues(arena: AstArena, token: Token): { h: number; s: number; l: number; a?: number | null } | null {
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
    let s: number = getNumber(arena, t);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    let l: number = getNumber(arena, t);

    if (arena.dataTypes[components[1]] === EnumToken.PercentageTokenType) {
        s *= 100;
    }

    if (arena.dataTypes[components[2]] === EnumToken.PercentageTokenType) {
        l *= 100;
    }

    let a = null;

    if (components.length === 4) {
        // @ts-ignore
        t = components[3];

        // @ts-ignore
        a = getNumber(arena, t);
    }

    return a == null ? { h, s, l } : { h, s, l, a };
}

/**
 * convert hsl channels to srgb
 */
export function hslvalues2srgbvalues(h: number, s: number, l: number, a: number | null = null): number[] {
    const sNorm = s / 100;
    const lNorm = l / 100;

    const chroma = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
    // the hue is an angle: -120deg and 600deg are 240deg
    const hPrime = (((h % 360) + 360) % 360) / 60;
    const x = chroma * (1 - Math.abs((hPrime % 2) - 1));

    let rTmp = 0;
    let gTmp = 0;
    let bTmp = 0;

    if (hPrime >= 0 && hPrime < 1) {
        [rTmp, gTmp, bTmp] = [chroma, x, 0];
    } else if (hPrime >= 1 && hPrime < 2) {
        [rTmp, gTmp, bTmp] = [x, chroma, 0];
    } else if (hPrime >= 2 && hPrime < 3) {
        [rTmp, gTmp, bTmp] = [0, chroma, x];
    } else if (hPrime >= 3 && hPrime < 4) {
        [rTmp, gTmp, bTmp] = [0, x, chroma];
    } else if (hPrime >= 4 && hPrime < 5) {
        [rTmp, gTmp, bTmp] = [x, 0, chroma];
    } else if (hPrime >= 5 && hPrime <= 6) {
        [rTmp, gTmp, bTmp] = [chroma, 0, x];
    }

    const m = lNorm - chroma / 2;

    const values = [rTmp + m, gTmp + m, bTmp + m];

    if (a != null) {
        values.push(a);
    }

    // Return exact float decimals instead of multiplying by 255
    return values;
}
