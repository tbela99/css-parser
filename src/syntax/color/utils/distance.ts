import type { Token } from "../../../@types/index.d.ts";
import type { AstArena } from "../../../ast/arena.ts";
import { convertColor } from "../color.ts";
import { getOKLABComponents } from "../oklab.ts";
import { ictcpValues } from "../ictp.ts";
import { ColorType } from "../../../ast/types.ts";
import { colorDistancePrecision } from "../../constants.ts";
import { toPrecisionValue } from "../../syntax.ts";

/**
 * Calculate the distance between two colors in the oklab color space: the euclidean distance of their L, a, b values
 * and their alpha. The colors are converted to oklab, from any color space but the hdr color spaces.
 *
 * {@link https://drafts.csswg.org/css-color-4/#comparing-color-values}
 *
 * ```ts
 * import {parseString, okLabDistance} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [orange, , other]} = parseString('#ff8000 #ff8001');
 *
 * console.log(okLabDistance(arena, orange, other)); // 0.00018
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the first color
 * @param color2 the second color
 * @returns the distance, null if a color cannot be converted (`currentcolor`, `var()`, an hdr color)
 */
export function okLabDistance(arena: AstArena, color1: Token, color2: Token): number | null {
    const c1: Token | null = convertColor(arena, color1, ColorType.OKLAB);
    const c2: Token | null = convertColor(arena, color2, ColorType.OKLAB);

    if (c1 == null || c2 == null) {
        return null;
    }

    const okLab1: [number, number, number, number?] = getOKLABComponents(arena, c1) as [
        number,
        number,
        number,
        number?,
    ];
    const okLab2: [number, number, number, number?] = getOKLABComponents(arena, c2) as [
        number,
        number,
        number,
        number?,
    ];

    if (okLab1 == null || okLab2 == null) {
        return null;
    }

    const diff = [okLab1[0] - okLab2[0], okLab1[1] - okLab2[1], okLab1[2] - okLab2[2]] as number[];

    // include alpha
    if (okLab1[3] != null || okLab2[3] != null) {
        diff.push((okLab1[3] ?? 1) - (okLab2[3] ?? 1));
    }

    return toPrecisionValue(Math.hypot(diff[0], diff[1], diff[2], diff[3] ?? 0));
}

/**
 * Check whether two colors are close in the oklab color space: each of their L, a, b values and their alpha (an omitted
 * alpha is 1) differ by at most `threshold`, see {@link okLabDistance}. With the default threshold, this is the color
 * comparison of css color 4: the colors are converted to oklab, and they are equal when all their components,
 * including the alpha, compare as equal using the standardized oklab ε of 0.00001.
 *
 * {@link https://www.w3.org/TR/css-color-4/#comparing-color-values}
 *
 * ```ts
 * import {parseString, isOkLabClose} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [orange, , other, , red, , translucent]} = parseString('#ff8000 #ff8001 red #ff000080');
 *
 * console.log(isOkLabClose(arena, orange, other)); // false
 * console.log(isOkLabClose(arena, orange, other, 0.001)); // true
 * console.log(isOkLabClose(arena, red, translucent)); // false: the alpha differs
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the first color
 * @param color2 the second color
 * @param threshold the maximum difference of each component. the default is `1e-5`, the standardized oklab ε of css
 * color 4 ({@link https://www.w3.org/TR/css-color-4/#comparing-color-values}): the colors are the same color
 * @returns false if a color cannot be converted
 */
export function isOkLabClose(
    arena: AstArena,
    color1: Token,
    color2: Token,
    threshold: number = colorDistancePrecision,
): boolean {
    const c1: Token | null = convertColor(arena, color1, ColorType.OKLAB);
    const c2: Token | null = convertColor(arena, color2, ColorType.OKLAB);

    if (c1 == null || c2 == null) {
        return false;
    }

    const okLab1: number[] | null = getOKLABComponents(arena, c1);
    const okLab2: number[] | null = getOKLABComponents(arena, c2);

    if (okLab1 == null || okLab2 == null) {
        return false;
    }

    for (let i = 0; i < 3; i++) {
        if (Math.abs(okLab1[i] - okLab2[i]) > threshold) {
            return false;
        }
    }

    // the alpha is compared too: an omitted alpha is 1
    return (okLab1[3] == null && okLab2[3] == null) || Math.abs((okLab1[3] ?? 1) - (okLab2[3] ?? 1)) <= threshold;
}

/**
 * Calculate the distance between two colors with the deltaE ITP (ΔE<sub>ITP</sub>) of css color hdr 1. The colors are
 * converted to ICtCp, from any color space: the hdr colors (`ictcp()`, `jzazbz()`, `jzczhz()`, `color(rec2100-pq …)`,
 * `color(rec2100-hlg …)`, `color(rec2100-linear …)`) and the sdr colors. A distance of 1 is a just noticeable
 * difference.
 *
 * The alpha is part of the distance, like in {@link okLabDistance}: when a color has an alpha, the difference of the
 * alphas (an omitted alpha is 1) is added to the root sum of squares, and scaled by 720 with the other terms. The alpha
 * is not part of ITU-R BT.2124: `red` and `#ff000080` are 360 apart, two opaque colors keep the deltaE ITP of the
 * recommendation.
 *
 * {@link https://drafts.csswg.org/css-color-hdr-1/#deltaEITP}
 *
 * ```ts
 * import {parseString, hdr1ColorDistance} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [pq, , ictcp]} = parseString('color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)');
 *
 * console.log(hdr1ColorDistance(arena, pq, ictcp)); // 0.353896
 *
 * const {tokens: [red, , translucent]} = parseString(arena, 'red #ff000080');
 *
 * console.log(hdr1ColorDistance(arena, red, translucent)); // 360: the alpha differs by 0.5
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the reference color
 * @param color2 the sample color
 * @returns the distance, null if a color cannot be converted (`currentcolor`, `var()`)
 */
export function hdr1ColorDistance(arena: AstArena, color1: Token, color2: Token): number | null {
    const ictcp1: number[] | null = ictcpValues(arena, color1);
    const ictcp2: number[] | null = ictcpValues(arena, color2);

    if (ictcp1 == null || ictcp2 == null) {
        return null;
    }

    return toPrecisionValue(deltaEITP(ictcp1, ictcp2));
}

/**
 * Check whether two colors are close with the deltaE ITP of css color hdr 1, see {@link hdr1ColorDistance}.
 *
 * ```ts
 * import {parseString, isHDR1ColorClose} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [pq, , ictcp]} = parseString('color(rec2100-pq .58 0 0) ictcp(44.6% -.129 .399)');
 *
 * console.log(isHDR1ColorClose(arena, pq, ictcp)); // true: the distance is less than 1
 * console.log(isHDR1ColorClose(arena, pq, ictcp, .1)); // false
 * ```
 *
 * @param arena the arena of the colors
 * @param color1 the reference color
 * @param color2 the sample color
 * @param threshold the maximum distance. the default is 1, the just noticeable difference of the metric: Recommendation
 * ITU-R BT.2124-0, Annex 1 ({@link https://www.itu.int/rec/R-REC-BT.2124-0-201901-I}) scales ΔE<sub>ITP</sub> by 720 so
 * that a distance of 1 is a just noticeable difference, css color hdr 1 uses the same formula
 * ({@link https://drafts.csswg.org/css-color-hdr-1/#deltaEITP}). two colors whose distance is at most 1 cannot be told
 * apart
 * @returns false if a color cannot be converted
 */
export function isHDR1ColorClose(arena: AstArena, color1: Token, color2: Token, threshold: number = 1): boolean {
    const distance: number | null = hdr1ColorDistance(arena, color1, color2);

    return distance != null && distance <= threshold;
}

/**
 * the deltaE ITP of two ICtCp colors: the scaled root sum of squares of ITU-R BT.2124-0 Annex 1. T is the half of Ct,
 * P is Cp. the difference of the alphas is added when a color has an alpha (an omitted alpha is 1), see
 * {@link hdr1ColorDistance}
 *
 * {@link https://drafts.csswg.org/css-color-hdr-1/#deltaEITP}
 * @param reference the ICtCp values of the reference: I in [0, 1], Ct and Cp in [-0.5, 0.5], the alpha in [0, 1]
 * @param sample the ICtCp values of the sample
 */
function deltaEITP(reference: number[], sample: number[]): number {
    const dI: number = reference[0] - sample[0];
    const dT: number = 0.5 * (reference[1] - sample[1]);
    const dP: number = reference[2] - sample[2];
    const dA: number = reference[3] == null && sample[3] == null ? 0 : (reference[3] ?? 1) - (sample[3] ?? 1);

    return 720 * Math.sqrt(dI * dI + dT * dT + dP * dP + dA * dA);
}
