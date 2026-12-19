/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.6.0
	License: MIT
 */
import { ColorType } from '../ast/types.js';
import { convertColor, colorValues, valuesToken } from '../syntax/color/color.js';
import { convertValues } from '../syntax/color/hub.js';

/**
 * convert an hdr color, or a `color-mix()` that mixes hdr colors, to `to`. the color is converted to xyz-d65 by
 * {@link convertColor}: the hdr colors are not converted to the other color spaces by it
 * @param arena
 * @param token
 * @param to
 */
function lowerColor(arena, token, to) {
    const xyz = convertColor(arena, token, ColorType.XYZ_D65);
    if (xyz == null || to === ColorType.XYZ_D65) {
        return xyz;
    }
    const color = colorValues(arena, xyz);
    const values = color == null ? null : convertValues(color.type, to, color.values);
    return values == null ? null : valuesToken(arena, to, values, color.alpha, true);
}

export { lowerColor };
