import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { minmax } from "./color.ts";

import { ColorType, EnumToken } from "../../ast/types.ts";
import { toPrecisionValue } from "../syntax.ts";

/**
 * an srgb channel to 0 - 255. the value is rounded to `colorPrecision` decimals on the 0 - 255 scale before it is
 * rounded to an integer: the precision loss of the conversions is removed (`color(display-p3 .5 .5 .5)` is
 * 127.49999999999998, not 127.5) while 127.499992 stays 127
 * @param value
 */
export function srgb2rgb(value: number): number {
    return minmax(Math.round(toPrecisionValue(value * 255)), 0, 255);
}

/**
 * create a `rgb()` token
 */
export function rgb2RgbToken(arena: AstArena, values: number[]): Token | null {
    const chi: Token[] = <Token[]>[
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];

    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }

    return arena.createColor("rgb", ColorType.RGB, chi);
}
