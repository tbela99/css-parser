import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { evaluate } from "../../ast/math/expression.ts";
import { ColorType, EnumAstNodeStatus, EnumToken } from "../../ast/types.ts";
import { hdrColorTypes } from "../constants.ts";
import { rgb2RgbToken, srgb2rgb } from "./rgb.ts";
import { hslToken } from "./hsl.ts";
import { hwbToken, hwbvalues } from "./hwb.ts";
import { getLABComponents, labToken } from "./lab.ts";
import { getLCHComponents, lchToken } from "./lch.ts";
import { getOKLABComponents, oklabToken } from "./oklab.ts";
import { getOKLCHComponents, oklchToken } from "./oklch.ts";
import { cmyktoken } from "./cmyk.ts";
import { getColorComponents } from "./utils/components.ts";
import { hex2srgbvalues, hslvalues, rgb2srgb } from "./srgb.ts";
import { colorMix } from "./color-mix.ts";
import { hexToken, reduceHexValue } from "./hex.ts";
import type { RelativeColorTypes } from "./relative-color.ts";
import { parseRelativeColorComponents } from "./relative-color.ts";
import { isColor, isIdentColor } from "../syntax.ts";
import { colorFuncColorSpace } from "../constants.ts";
import { trimArray } from "../../validation/match.ts";
import { alpha } from "./alpha.ts";
import { equalsIgnoreCase } from "../../parser/utils/text.ts";
import { colorTypeName, colorTypeOf, isHdrColor } from "./utils/color-type.ts";
import { convertValues, isConvertibleColorType } from "./hub.ts";

/**
 * Converts a color to another color space
 * @param arena
 * @param token
 * @param to
 *
 * ```ts
 *
 *     const token = arena.createColor('#F00', ColorType.HEX)
 *     const result = convertColor(arena, token, ColorType.LCH);
 *
 * ```
 */
export function convertColor(arena: AstArena, token: Token, to: ColorType): Token | null {
    // the color is invalid (`rgb(300 0 0 / 2 3)`), or it cannot be converted (`rgb(var(--a) 0 0)`, `rgb(from
    // currentcolor r g b)`), see isColor(). the hdr colors are converted to xyz-d65 and to the other hdr color spaces
    // only: they do not lose information, the conversion to the other color spaces would clamp the values
    if (!isColor(arena, token) || (to !== ColorType.XYZ_D65 && !hdrColorTypes.has(to) && isHdrColor(arena, token))) {
        return null;
    }

    if (
        arena.colorType[token] === ColorType.SYS ||
        arena.colorType[token] === ColorType.DPSYS ||
        (isIdentColor(arena, token) && "currentcolor" === arena.resolveString(arena.stringValue[token]))
    ) {
        return token;
    }

    if (arena.colorType[token] === ColorType.ALPHA) {
        const args: Token[] = arena
            .tokens(token)
            .filter(
                (token: Token) =>
                    arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[token] !== EnumToken.CommentTokenType,
            );

        if (
            args.length > 1 &&
            arena.dataTypes[args[args.length - 2]] === EnumToken.LiteralTokenType &&
            "/" === arena.resolveString(arena.stringValue[args[args.length - 2]])
        ) {
            args.splice(args.length - 2, 1);
        }

        let values = trimArray(arena, args.slice(1));

        const result: Token | null = alpha(arena, values[0], values[1]);

        if (result == null) {
            return null;
        }

        token = result;
    }

    if (arena.colorType[token] === ColorType.COLOR_MIX && to !== ColorType.COLOR_MIX) {
        const children: Token[][] = arena.tokens(token).reduce(
            (acc: Token[][], t: Token) => {
                if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
                    acc.push([]);
                } else if (
                    arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                    arena.dataTypes[t] !== EnumToken.CommentTokenType
                ) {
                    acc[acc.length - 1].push(t);
                }

                return acc;
            },
            [[]] as number[][],
        );

        const result: Token | null = colorMix(arena, ...children.flat(2));

        if (result == null) {
            return null;
        }

        token = result;
    }

    if (
        arena.resolveString(arena.unit[token]) === "rel" &&
        ["rgb", "hsl", "hwb", "lab", "lch", "oklab", "oklch", "color"].some((t) =>
            equalsIgnoreCase(t, arena.resolveString(arena.stringValue[token])),
        )
    ) {
        const chi: Token[] | null = getColorComponents(arena, token);
        const offset: number = arena.resolveString(arena.stringValue[token]) === "color" ? 2 : 1;

        if (chi != null) {
            // @ts-ignore
            const color: Token = chi[1];
            const components: Record<RelativeColorTypes, Token> = parseRelativeColorComponents(
                arena,
                equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "color")
                    ? arena.resolveString(arena.stringValue[chi[offset]])
                    : (arena.resolveString(arena.stringValue[token]) as string),
                color,
                chi[offset + 1],
                chi[offset + 2],
                chi[offset + 3],
                chi[offset + 4],
            ) as Record<RelativeColorTypes, Token>;

            if (components == null) {
                return null;
            }

            const name: string = arena.resolveString(arena.stringValue[token]);
            const tk: Token = arena.createColor(
                name,
                colorTypeOf(name) ?? ColorType.NONE,
                name === "color" ? [arena.clone(chi[offset])] : [],
            );

            const seen: Set<Token> = new Set();

            for (const t of Object.values(components)) {
                // a component token may be used more than once: rgb(from #ff0 r g r)
                // inlined: arena.take(t)
                arena.appendToken(
                    tk,
                    seen.has(t) ? arena.clone(t, true) : arena.parents[t] === 0 ? t : arena.clone(t, true),
                );
                seen.add(t);
            }

            arena.copyLocation(tk, token);
            token = tk;
        }
    }

    if (arena.colorType[token] === to) {
        if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
            const value: string = arena.resolveString(arena.stringValue[token]);
            const val: string = reduceHexValue(value);

            // the shortest form is a new token: the color is not modified, it may be rendered again with other options
            // (`convertColor: false` renders it as it is written)
            if (val !== value) {
                const tk: Token = arena.createColor(val, val[0] === "#" ? ColorType.HEX : ColorType.LIT);

                arena.copyLocation(tk, token);
                return tk;
            }
        }

        return token;
    }

    if (arena.colorType[token] === ColorType.COLOR) {
        const colorSpace: Token | null = arena.findToken(
            token,
            (arena: AstArena, t: Token) =>
                arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[t] !== EnumToken.CommentTokenType,
        );

        if (colorSpace != null && arena.resolveString(arena.stringValue[colorSpace]) === colorTypeName(to)) {
            for (const chi of arena.tokens(token)) {
                if (arena.dataTypes[chi] === EnumToken.NumberTokenType && !arena.hasFraction(chi)) {
                    arena.numericValue[chi] = getNumber(arena, chi);
                }
            }

            return token;
        }
    }

    // the color is converted through xyz-d65, see convertValues()
    const color: ColorValues | null = colorValues(arena, token);

    if (color == null) {
        return null;
    }

    const values: number[] | null = convertValues(color.type, to, color.values);

    return values == null
        ? null
        : valuesToken(arena, to, values, color.alpha, hdrColorTypes.has(color.type) || hdrColorTypes.has(to));
}

/**
 * clamp a value between two bounds
 */
export function minmax(value: number, min: number, max: number): number {
    return value < min ? min : value > max ? max : value;
}

/**
 * the channels of a color in its color space, see {@link colorValues}
 */
export interface ColorValues {
    /**
     * the color space of the channels, see {@link convertValues}
     */
    type: ColorType;
    /**
     * the channels, without the alpha
     */
    values: number[];
    /**
     * the alpha, null if it is not written
     */
    alpha: number | null;
}

/**
 * the value of 100% of the channels of the hdr color functions (css-color-hdr-1)
 */
const hdrPercentages: Map<ColorType, number[]> = new Map([
    [ColorType.JZAZBZ, [1, 0.21, 0.21]],
    [ColorType.JZCZHZ, [1, 0.26, 1]],
    [ColorType.ICTCP, [1, 0.5, 0.5]],
]);

/**
 * the channels of a color in its color space: the rgb colors (`rgb()`, hex and named colors) are srgb, the channels of
 * `color()` are in its color space. see {@link convertValues}
 * @param arena
 * @param token
 */
export function colorValues(arena: AstArena, token: Token): ColorValues | null {
    let values: number[] | null = null;
    let type: ColorType = arena.colorType[token];
    let alpha: number | null = null;

    switch (type) {
        case ColorType.LIT:
        case ColorType.HEX:
            values = hex2srgbvalues(arena, token);
            type = ColorType.SRGB;
            break;

        case ColorType.RGB: {
            const components: Token[] | null = getColorComponents(arena, token);

            values = rgb2srgb(arena, token);
            type = ColorType.SRGB;

            // the alpha `none` is 0: `rgb(255 255 0 / none)` is `#ff00`
            if (values != null && components != null && components.length > 3) {
                values[3] = getNumber(arena, components[3]);
            }

            break;
        }

        case ColorType.HSL: {
            const hsl = hslvalues(arena, token);

            values = hsl == null ? null : [hsl.h, hsl.s, hsl.l].concat(hsl.a == null ? [] : [hsl.a]);
            break;
        }

        case ColorType.HWB: {
            const hwb = hwbvalues(arena, token);

            values = hwb == null ? null : [hwb.h, hwb.w, hwb.b].concat(hwb.a == null ? [] : [hwb.a]);
            break;
        }

        case ColorType.DEVICE_CMYK: {
            const components: Token[] | null = getColorComponents(arena, token);

            if (components == null || components.length < 4) {
                return null;
            }

            values = components.map((component: Token): number => getNumber(arena, component));

            if (values.length > 4) {
                alpha = values[4];
            }

            return { type, values: values.slice(0, 4), alpha };
        }

        case ColorType.LAB:
            values = getLABComponents(arena, token);
            break;

        case ColorType.LCH:
            values = getLCHComponents(arena, token);
            break;

        case ColorType.OKLAB:
            values = getOKLABComponents(arena, token);
            break;

        case ColorType.OKLCH:
            values = getOKLCHComponents(arena, token);
            break;

        case ColorType.JZAZBZ:
        case ColorType.JZCZHZ:
        case ColorType.ICTCP: {
            const components: Token[] | null = getColorComponents(arena, token);
            const percentages: number[] = hdrPercentages.get(type) as number[];

            if (components == null || components.length < 3) {
                return null;
            }

            values = components.map((component: Token, index: number): number =>
                index === 2 && type === ColorType.JZCZHZ
                    ? getAngle(arena, component) * 360
                    : getNumber(arena, component) *
                      (index < 3 && arena.dataTypes[component] === EnumToken.PercentageTokenType
                          ? percentages[index]
                          : 1),
            );
            break;
        }

        case ColorType.COLOR:
            return colorFunctionValues(arena, token);
    }

    if (values == null) {
        return null;
    }

    if (values.length > 3) {
        alpha = values[3];
    }

    return { type, values: values.slice(0, 3), alpha };
}

/**
 * the channels of a `color()` color in its color space
 * @param arena
 * @param token
 */
function colorFunctionValues(arena: AstArena, token: Token): ColorValues | null {
    const components: Token[] | null = getColorComponents(arena, token);

    if (components == null || components.length < 4) {
        return null;
    }

    const colorSpace: Token = components.shift() as Token;
    const values: number[] = [];

    for (let component of components) {
        if (arena.dataTypes[component] === EnumToken.MathFunctionTokenType) {
            const result: Token[] = evaluate(arena, [component]);

            if (result.length !== 1) {
                return null;
            }

            component = result[0];
        }

        if (
            arena.dataTypes[component] !== EnumToken.NumberTokenType &&
            arena.dataTypes[component] !== EnumToken.PercentageTokenType &&
            (arena.dataTypes[component] !== EnumToken.IdenTokenType ||
                !equalsIgnoreCase(arena.resolveString(arena.stringValue[component]), "none"))
        ) {
            return null;
        }

        values.push(getNumber(arena, component));
    }

    const space: string = arena.resolveString(arena.lowerStringId(arena.stringValue[colorSpace]));
    const alpha: number | null = values.length > 3 ? values[3] : null;

    // the lab and lch color spaces: the channels have the ranges of lab(), oklab(), lch() and oklch()
    if (space === "lab" || space === "oklab" || space === "lch" || space === "oklch") {
        const ok: boolean = space === "oklab" || space === "oklch";
        const polar: boolean = space === "lch" || space === "oklch";
        // the value of 100% of each channel: lightness, a / chroma, b
        const scale = (index: number, percentage: number): number =>
            values[index] * (arena.dataTypes[components[index]] === EnumToken.PercentageTokenType ? percentage : 1);

        return {
            type: polar ? (ok ? ColorType.OKLCH : ColorType.LCH) : ok ? ColorType.OKLAB : ColorType.LAB,
            values: [
                scale(0, ok ? 1 : 100),
                scale(1, polar ? (ok ? 0.4 : 150) : ok ? 0.4 : 125),
                polar ? getAngle(arena, components[2]) * 360 : scale(2, ok ? 0.4 : 125),
            ],
            alpha,
        };
    }

    const type: ColorType | null = colorTypeOf(space);

    return type == null || !isConvertibleColorType(type) ? null : { type, values: values.slice(0, 3), alpha };
}

/**
 * the srgb values of a `color()` color, the alpha is the fourth value
 * @param arena
 * @param token
 */
export function color2srgbvalues(arena: AstArena, token: Token): number[] | null {
    const color: ColorValues | null = colorFunctionValues(arena, token);

    if (color == null) {
        return null;
    }

    const values: number[] | null = convertValues(color.type, ColorType.SRGB, color.values);

    return values == null ? null : color.alpha == null ? values : values.concat(color.alpha);
}

/**
 * the color of the channels of a color space
 * @param arena
 * @param to the color type of the color
 * @param values the channels, see {@link convertValues}
 * @param alpha
 */
export function valuesToken(
    arena: AstArena,
    to: ColorType,
    values: number[],
    alpha: number | null,
    hdr: boolean = false,
): Token | null {
    // the alpha is kept when it is not 1
    const withAlpha: number[] = alpha == null || alpha === 1 ? values : values.concat(alpha);

    switch (to) {
        case ColorType.HEX:
        case ColorType.LIT: {
            let hex: string = "#";

            for (let i = 0; i < 3; i++) {
                hex += srgb2rgb(values[i]).toString(16).padStart(2, "0");
            }

            if (alpha != null && alpha < 1) {
                hex += Math.round(255 * minmax(alpha, 0, 1))
                    .toString(16)
                    .padStart(2, "0");
            }

            return hexToken(arena, hex);
        }

        case ColorType.RGB:
            return rgb2RgbToken(arena, values.map(srgb2rgb).concat(alpha == null || alpha === 1 ? [] : [alpha]));

        case ColorType.HSL:
            return hslToken(arena, withAlpha);

        case ColorType.HWB:
            return hwbToken(arena, withAlpha);

        case ColorType.DEVICE_CMYK:
            return cmyktoken(arena, withAlpha);

        case ColorType.LAB:
            return labToken(arena, withAlpha);

        case ColorType.LCH:
            return lchToken(arena, withAlpha);

        case ColorType.OKLAB:
            return oklabToken(arena, withAlpha);

        case ColorType.OKLCH:
            return oklchToken(arena, withAlpha);
    }

    const chi: Token[] = values.map((value: number): Token => {
        const channel: Token = arena.createToken(EnumToken.NumberTokenType, value);

        // a color converted from or to an hdr color space is rendered with more precision, see hdrColorPrecision
        if (hdr) {
            arena.flags[channel] |= EnumAstNodeStatus.HdrPrecision;
        }

        return channel;
    });

    if (alpha != null && alpha !== 1) {
        chi.push(
            arena.createToken(EnumToken.LiteralTokenType, "/"),
            arena.createToken(EnumToken.PercentageTokenType, alpha * 100),
        );
    }

    const colorSpace: string = colorTypeName(to);

    // the color functions: `jzazbz()`, `jzczhz()`, `ictcp()`
    if (!colorFuncColorSpace.includes(colorSpace) && !hdrColorTypes.has(to)) {
        return null;
    }

    return colorFuncColorSpace.includes(colorSpace) ||
        to === ColorType.REC2100_PQ ||
        to === ColorType.REC2100_HLG ||
        to === ColorType.REC2100_LINEAR
        ? arena.createColor(
              "color",
              ColorType.COLOR,
              [arena.createToken(EnumToken.IdenTokenType, colorSpace)].concat(chi),
          )
        : arena.createColor(colorSpace, to, chi);
}

/**
 * clamp color values
 * @param arena
 * @param token
 */
export function clamp(arena: AstArena, token: Token): Token {
    if (arena.colorType[token] === ColorType.RGB) {
        let index: number = 0;

        for (let t = arena.firstToken[token]; t !== 0; t = arena.nextSibling[t]) {
            const typ: EnumToken = arena.dataTypes[t];

            if (
                typ === EnumToken.LiteralTokenType ||
                typ === EnumToken.CommaTokenType ||
                typ === EnumToken.WhitespaceTokenType
            ) {
                continue;
            }

            if (index <= 2) {
                if (typ === EnumToken.NumberTokenType) {
                    arena.numericValue[t] = minmax(arena.numericValue[t], 0, 255);
                } else if (typ === EnumToken.PercentageTokenType) {
                    arena.numericValue[t] = minmax(arena.numericValue[t], 0, 100);
                }
            } else {
                if (typ === EnumToken.NumberTokenType) {
                    arena.numericValue[t] = minmax(arena.numericValue[t], 0, 1);
                } else if (typ === EnumToken.PercentageTokenType) {
                    arena.numericValue[t] = minmax(arena.numericValue[t], 0, 100);
                }
            }

            index++;
        }
    }

    return token;
}

/**
 * numeric value of a number, percentage, fraction or `none` token. percentages are divided by 100
 * @param arena
 * @param token
 */
export function getNumber(arena: AstArena, token: Token): number {
    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[token]) === "none") {
        return 0;
    }

    let val: number;
    const fraction: Token = arena.getFraction(token);

    if (fraction !== 0) {
        val = arena.numericValue[arena.firstChild[fraction]] / arena.numericValue[arena.lastChild[fraction]];
    } else {
        val = arena.numericValue[token];
    }

    return typ === EnumToken.PercentageTokenType ? val / 100 : val;
}

/**
 * convert angle to turn
 * @param arena
 * @param token
 */
export function getAngle(arena: AstArena, token: Token): number {
    const typ: EnumToken = arena.dataTypes[token];

    if (typ === EnumToken.IdenTokenType) {
        if (arena.resolveString(arena.stringValue[token]) === "none") {
            return 0;
        }
    }

    const val: number = getNumber(arena, token);

    if (typ === EnumToken.AngleTokenType) {
        switch (arena.resolveString(arena.unit[token])) {
            case "deg":
                return val / 360;

            case "rad":
                return val / (2 * Math.PI);

            case "grad":
                return val / 400;

            case "turn":
                return val;
        }
    }

    return val / 360;
}
