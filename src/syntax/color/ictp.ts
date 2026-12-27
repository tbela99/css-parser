import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import type { ColorValues } from "./color.ts";
import { colorValues, convertColor } from "./color.ts";
import { convertValues } from "./hub.ts";
import { ColorType } from "../../ast/types.ts";
import { COLORS_NAMES } from "../constants.ts";
import { isColor } from "../syntax.ts";
import { multiplyMatrix, pqDecode, pqEncode } from "./utils/pq.ts";

/**
 * the pq encoded lms cone responses to ictcp
 */
const LMS_PQ_TO_ICTCP = [
  [ 0.500000000000000,  0.500000000000000,  0.000000000000000],
  [ 1.613769531250000, -3.323486328125000,  1.709716796875000],
  [ 4.378173828125000, -4.245605468750000, -0.132568359375000],
];

/**
 * ictcp to the pq encoded lms cone responses
 */
const ICTCP_TO_LMS_PQ = [
  [ 1.000000000000000,  0.008609037037933,  0.111029625003026],
  [ 1.000000000000000, -0.008609037037933, -0.111029625003026],
  [ 1.000000000000000,  0.560031335710679, -0.320627174987319],
];

// absolute lms (cd/m²) -> ictcp
/**
 * convert the lms cone responses to ictcp
 */
export function lmsToIctcp(lms: [number, number, number]): [number, number, number] {
  const lmsPQ = lms.map((v) => pqEncode(v, 10000));
  return multiplyMatrix(LMS_PQ_TO_ICTCP, lmsPQ as [number, number, number]) as [number, number, number];
}

// ictcp -> absolute lms (cd/m²)
/**
 * convert ictcp to the lms cone responses
 */
export function ictcpToLms(ictcp: [number, number, number]): [number, number, number] {
  const lmsPQ = multiplyMatrix(ICTCP_TO_LMS_PQ, ictcp);
  return lmsPQ.map((v) => pqDecode(v, 10000)) as [number, number, number];
}

/**
 * the ICtCp values of a color (css-color-hdr-1): the color is converted from the values of its color space, without
 * rounding. the colors that do not have values (`color-mix()`, relative colors) are converted to `xyz-d65` first
 *
 * ```ts
 * import {parseString} from '@tbela99/css-parser';
 *
 * const {arena, tokens: [color]} = parseString('color(rec2100-pq .58 0 0)');
 *
 * console.log(ictcpValues(arena, color)); // ≈ [0.446445, -0.129412, 0.398965]
 * console.log(ictcpValues(arena, parseString(arena, '#ff000080').tokens[0])); // ≈ [0.427880, -0.115704, 0.278729, 0.5]
 * ```
 *
 * @param arena the arena of the color
 * @param token the color
 * @returns the I, Ct and Cp values, and the alpha when it is written (`#ff000080`, `rgb(255 0 0 / 50%)`). null if the
 * color cannot be converted (`currentcolor`, the system colors, `var()`)
 */
export function ictcpValues(arena: AstArena, token: Token): number[] | null {
    const type: ColorType = arena.colorType[token];

    // the value of `currentcolor`, of the system colors and of `var()` is not known
    if (
        !isColor(arena, token) ||
        type === ColorType.SYS ||
        type === ColorType.DPSYS ||
        (type === ColorType.LIT && COLORS_NAMES[arena.resolveString(arena.lowerStringId(arena.stringValue[token]))] == null)
    ) {
        return null;
    }

    let color: ColorValues | null = colorValues(arena, token);

    if (color == null) {
        const converted: Token | null = convertColor(arena, token, ColorType.XYZ_D65);

        color = converted == null ? null : colorValues(arena, converted);
    }

    if (color == null) {
        return null;
    }

    const values: number[] | null = convertValues(color.type, ColorType.ICTCP, color.values);

    return values == null || color.alpha == null ? values : values.concat(color.alpha);
}
