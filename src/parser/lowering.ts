// the syntax lowering: the modern css syntax is converted into a syntax that the older browsers support, see
// Features. every feature is opt-in
import type { AstArena } from "../ast/arena.ts";
import { ColorType } from "../ast/types.ts";
import { type ColorValues, colorValues, convertColor, valuesToken } from "../syntax/color/color.ts";
import { convertValues } from "../syntax/color/hub.ts";

/**
 * convert an hdr color, or a `color-mix()` that mixes hdr colors, to `to`. the color is converted to xyz-d65 by
 * {@link convertColor}: the hdr colors are not converted to the other color spaces by it
 * @param arena
 * @param token
 * @param to
 */
export function lowerColor(arena: AstArena, token: number, to: ColorType): number | null {
    const xyz: number | null = convertColor(arena, token, ColorType.XYZ_D65);

    if (xyz == null || to === ColorType.XYZ_D65) {
        return xyz;
    }

    const color: ColorValues | null = colorValues(arena, xyz);
    const values: number[] | null = color == null ? null : convertValues(color.type, to, color.values);

    return values == null ? null : valuesToken(arena, to, values, color!.alpha, true);
}
