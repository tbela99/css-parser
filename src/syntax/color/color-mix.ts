import type { Token } from "../../@types/index.d.ts";
import type { AstArena } from "../../ast/arena.ts";
import { ColorType, EnumAstNodeStatus, EnumToken } from "../../ast/types.ts";
import { getNumber, minmax, type ColorValues, colorValues, valuesToken } from "./color.ts";
import { hslvalues } from "./srgb.ts";
import { getLCHComponents } from "./lch.ts";
import { hwbvalues } from "./hwb.ts";
import { getColorComponents } from "./utils/components.ts";
import { getOKLCHComponents } from "./oklch.ts";
import { isPolarColorspace, isRectangularOrthogonalColorspace, parseColor } from "../syntax.ts";
import { equalsIgnoreCase } from "../../parser/utils/text.ts";
import { colorRange, epsilon } from "../constants.ts";
import { colorTypeOf, isHdrColor } from "./utils/color-type.ts";
import { convertValues } from "./hub.ts";

/**
 * adjust two hues for an interpolation method: `shorter`, `longer`, `increasing`, `decreasing`
 */
function interpolateHue(interpolationMethod: string, h1: number, h2: number): number[] {
    switch (interpolationMethod) {
        case "longer":
            if (h2 - h1 < 180 && h2 - h1 > 0) {
                h1 += 360;
            } else if (h2 - h1 <= 0 && h2 - h1 > -180) {
                h2 += 360;
            }

            break;

        case "increasing":
            if (h2 < h1) {
                h2 += 360;
            }

            break;

        case "decreasing":
            if (h2 > h1) {
                h1 += 360;
            }

            break;

        case "shorter":
        default:
            // shorter
            if (h2 - h1 > 180) {
                h1 += 360;
            } else if (h2 - h1 < -180) {
                h2 += 360;
            }

            break;
    }

    return [h1, h2];
}
/**
 * an lch or oklch color without chroma, black or white: its hue is powerless. the converted values are not rounded,
 * they are compared to {@link epsilon}
 * @param color
 * @param white the lightness of white
 */
function isAchromatic(color: number[], white: number): boolean {
    const chroma: number = color[1];
    const lightness: number = color[0];

    return (
        (-epsilon < chroma && chroma < epsilon) ||
        (-epsilon < lightness && lightness < epsilon) ||
        (white - epsilon < lightness && lightness < white + epsilon)
    );
}

/**
 * the hue of an hsl or hwb color that is gray, black or white is powerless: it is a missing component
 * @param colorSpace
 * @param color
 */
function isPowerlessHue(colorSpace: string, color: number[]): boolean {
    return (
        (colorSpace === "hsl" && (color[1] <= 0.001 || color[2] <= 0.001 || color[2] >= 99.999)) ||
        (colorSpace === "hwb" && color[1] + color[2] >= 99.999)
    );
}

/**
 * Compute color mix
 * @param arena
 * @param args
 * @returns
 */
export function colorMix(arena: AstArena, ...args: Token[]): Token | null {
    // invalid color or custom color profile
    if (args.length === 0 || arena.dataTypes[args[0]] === EnumToken.DashedIdenTokenType) {
        return null;
    }

    let i: number = 0;
    let missingPercentageCount: number = 0;
    let totalPercentage: number = 0;
    let leftOverPercentage: number = 0;
    let colorSpace: string = "oklab";
    // the hue is interpolated in the polar color spaces only: the third channel of a rectangular color space (the `b`
    // of lab) is not a hue. `color-mix(in lab, red, blue)` was interpolated with the shorter hue
    let hueInterpolationMethod: string | null = null;
    let values: number[] | null = null;
    const percentages: Array<number | null> = [];
    const componentValues: number[][] = [];
    const colorComponents: Token[][] = [];
    const colors: Token[] = [];

    if (arena.dataTypes[args[i]] === EnumToken.IdenTokenType) {
        if (!equalsIgnoreCase(arena.resolveString(arena.stringValue[args[i++]]), "in")) {
            return null;
        }

        if (arena.dataTypes[args[i]] !== EnumToken.IdenTokenType) {
            return null;
        }

        if (isRectangularOrthogonalColorspace(arena, args[i])) {
            colorSpace = arena.resolveString(arena.stringValue[args[i++]]);
        } else if (isPolarColorspace(arena, args[i])) {
            colorSpace = arena.resolveString(arena.stringValue[args[i++]]);
            hueInterpolationMethod = "shorter";

            if (
                arena.dataTypes[args[i]] !== EnumToken.IdenTokenType &&
                arena.dataTypes[args[i]] !== EnumToken.ColorTokenType
            ) {
                return null;
            }

            if (
                arena.dataTypes[args[i]] === EnumToken.IdenTokenType &&
                !equalsIgnoreCase(arena.resolveString(arena.stringValue[args[i]]), "hue")
            ) {
                if (arena.dataTypes[args[i]] !== EnumToken.IdenTokenType) {
                    return null;
                }

                hueInterpolationMethod = arena.resolveString(arena.stringValue[args[i++]]);

                switch (hueInterpolationMethod) {
                    case "increasing":
                    case "decreasing":
                    case "longer":
                    case "shorter":
                        break;
                    default:
                        return null;
                }

                if (!equalsIgnoreCase(arena.resolveString(arena.stringValue[args[i++]]), "hue")) {
                    return null;
                }
            }
        }
    }

    while (i < args.length) {
        if (
            arena.dataTypes[args[i]] !== EnumToken.ColorTokenType ||
            ColorType.SYS === arena.colorType[args[i]] ||
            ColorType.DPSYS === arena.colorType[args[i]] ||
            ColorType.NON_STD === arena.colorType[args[i]] ||
            ColorType.CUSTOM_COLOR === arena.colorType[args[i]] ||
            equalsIgnoreCase(arena.resolveString(arena.stringValue[args[i]]), "currentcolor")
        ) {
            return null;
        }

        colorComponents.push(getColorComponents(arena, args[i]) as number[]);

        // the colors are converted to the color space of the interpolation through xyz-d65, see convertValues()
        const color: ColorValues | null = colorValues(
            arena,
            arena.dataTypes[args[i]] === EnumToken.IdenTokenType ? parseColor(arena, args[i]) : args[i],
        );
        const target: ColorType | null = colorTypeOf(colorSpace);

        // device-cmyk() is not allowed in color-mix()
        values =
            color == null || target == null || color.type === ColorType.DEVICE_CMYK
                ? null
                : convertValues(color.type, target, color.values);

        if (values == null) {
            return null;
        }

        if (color!.alpha != null && color!.alpha !== 1) {
            values.push(color!.alpha);
        }

        colors.push(processPowerlessComponents(arena, args[i]));
        componentValues.push(values as number[]);
        // colors.push(args[i++]);
        i++;

        if (i >= args.length) {
            missingPercentageCount++;
            percentages.push(null);
            break;
        }

        if (arena.dataTypes[args[i]] === EnumToken.ColorTokenType) {
            percentages.push(null);
            missingPercentageCount++;
            continue;
        }

        if (
            arena.dataTypes[args[i]] === EnumToken.PercentageTokenType ||
            (arena.dataTypes[args[i]] === EnumToken.NumberTokenType && 0 === arena.numericValue[args[i]])
        ) {
            if (arena.numericValue[args[i]] < 0) {
                return null;
            }

            percentages.push(minmax(getNumber(arena, args[i++]), 0, 1));
            totalPercentage += percentages.at(-1) as number;
        }
    }

    // no color: `color-mix(in srgb)`
    if (colors.length === 0) {
        return null;
    }

    // normalize percentages
    if (missingPercentageCount > 0) {
        let normalizedTotalPercentages = totalPercentage > 1 ? 0 : 1 - totalPercentage;

        for (i = 0; i < percentages.length; i++) {
            if (percentages[i] == null) {
                percentages[i] = normalizedTotalPercentages / missingPercentageCount;
            }
        }

        totalPercentage = 0;

        for (i = 0; i < percentages.length; i++) {
            totalPercentage += percentages[i] as number;
        }
    }

    if (totalPercentage !== 1) {
        if (totalPercentage < 1) {
            leftOverPercentage = 1 - totalPercentage;
        }

        const perc: number = totalPercentage === 0 ? 1 : totalPercentage;

        // scale down percentages
        for (i = 0; i < percentages.length; i++) {
            percentages[i] = (percentages[i] as number) / perc;
        }
    }

    const stack: Array<{ color: number[]; alpha: number }> = [];
    // const lchSpaces: string[] = ["lch", "oklch"];
    const isLCHOrOKLCH: boolean = colorSpace === "lch" || colorSpace === "oklch";

    i = componentValues.length;

    while (i--) {
        stack.push({
            color: componentValues[i],
            alpha: percentages[i] as number,
        });
    }

    let currentIndex: number = 0;
    let r1: { color: number[]; alpha: number };
    let r2: { color: number[]; alpha: number };
    let r: { color: number[]; alpha: number };
    let combinedPercentage: number;
    let progress: number;
    let mult1: number;
    let mult2: number;
    let mult: number;
    let premult1: number[];
    let premult2: number[];
    let mixedPremult: number[];
    let offset1: number = arena.colorType[colors[0]] === ColorType.COLOR ? 1 : 0;

    if (
        colorComponents[0][offset1 + 3] != null &&
        arena.dataTypes[colorComponents[0][offset1 + 3]] === EnumToken.IdenTokenType &&
        arena.resolveString(arena.stringValue[colorComponents[0][offset1 + 3]]) === "none" &&
        colorComponents[1].length === offset1 + 4
    ) {
        // fix powerless alpha for last color if previous color has alpha
        stack[stack.length - 1].color[3] = stack[stack.length - 2].color[3];
    }

    // console.error(stack);

    if (stack.length > 1) {
        // powerless hue for lch spaces
        // if (lchSpaces.includes(colorSpace)) {
        // console.error(JSON.stringify({colorSpace1, colorSpace, stack, colorComponents}, null, 1));
        if (
            (stack[stack.length - 1].color[0] === 0 &&
                arena.dataTypes[colorComponents[0][offset1]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[0][offset1]]) === "none") ||
            arena.flags[colorComponents[0][0]] & EnumAstNodeStatus.PowerlessColorComponent ||
            isPowerlessHue(colorSpace, stack[stack.length - 1].color)
        ) {
            stack[stack.length - 1].color[0] = stack[stack.length - 2].color[0]!;
        }
        if (
            (stack[stack.length - 1].color[1] === 0 &&
                arena.dataTypes[colorComponents[0][offset1 + 1]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[0][offset1 + 1]]) === "none") ||
            arena.flags[colorComponents[0][1]] & EnumAstNodeStatus.PowerlessColorComponent
        ) {
            stack[stack.length - 1].color[1] = stack[stack.length - 2].color[1]!;
        }
        if (
            (stack[stack.length - 1].color[2] === 0 &&
                arena.dataTypes[colorComponents[0][offset1 + 2]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[0][offset1 + 2]]) === "none") ||
            arena.flags[colorComponents[0][2]] & EnumAstNodeStatus.PowerlessColorComponent ||
            (isLCHOrOKLCH &&
                isAchromatic(
                    stack[stack.length - 1].color,
                    colorRange[arena.colorType[colors[0]] === ColorType.LCH ? "lch" : "oklch"].l[1],
                ))
        ) {
            stack[stack.length - 1].color[2] = stack[stack.length - 2].color[2]!;
        }
        // }
    }

    // console.error([arena.dataTypes[colorComponents[0][offset1]] == EnumToken.IdenTokenType, arena.resolveString(arena.stringValue[colorComponents[0][offset1]]) == "none"]);
    // console.error(isLCHOrOKLCH, colorComponents, stack);

    while (stack.length > 1) {
        r1 = stack.pop()!;
        r2 = stack.pop()!;

        offset1 = arena.colorType[colors[++currentIndex]] === ColorType.COLOR ? 1 : 0;

        // r2 powerless alpha
        if (
            colorComponents[currentIndex][offset1 + 3] != null &&
            arena.dataTypes[colorComponents[currentIndex][offset1 + 3]] === EnumToken.IdenTokenType &&
            arena.resolveString(arena.stringValue[colorComponents[currentIndex][offset1 + 3]]) === "none"
        ) {
            // fix powerless alpha for last color if previous color has alpha
            r2.color[3] = r1.color[3];
        }

        // powerless hue for lch spaces
        if (
            (r2.color[0] === 0 &&
                arena.dataTypes[colorComponents[currentIndex][offset1]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[currentIndex][offset1]]) === "none") ||
            arena.flags[colorComponents[currentIndex][offset1]] & EnumAstNodeStatus.PowerlessColorComponent ||
            isPowerlessHue(colorSpace, r2.color)
        ) {
            r2.color[0] = r1.color[0];
        }
        if (
            (r2.color[1] === 0 &&
                arena.dataTypes[colorComponents[currentIndex][offset1 + 1]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[currentIndex][offset1 + 1]]) === "none") ||
            arena.flags[colorComponents[currentIndex][offset1 + 1]] & EnumAstNodeStatus.PowerlessColorComponent
        ) {
            r2.color[1] = r1.color[1];
        }
        if (
            (r2.color[2] === 0 &&
                arena.dataTypes[colorComponents[currentIndex][offset1 + 2]] === EnumToken.IdenTokenType &&
                arena.resolveString(arena.stringValue[colorComponents[currentIndex][offset1 + 2]]) === "none") ||
            arena.flags[colorComponents[currentIndex][offset1 + 2]] & EnumAstNodeStatus.PowerlessColorComponent ||
            (isLCHOrOKLCH &&
                isAchromatic(
                    r2.color,
                    colorRange[arena.colorType[colors[currentIndex]] === ColorType.LCH ? "lch" : "oklch"].l[1],
                ))
        ) {
            r2.color[2] = r1.color[2];
        }

        if (hueInterpolationMethod != null) {
            // the hue is in degrees
            const hueIndex: number = colorSpace === "hwb" || colorSpace === "hsl" ? 0 : 2;
            const [h1, h2] = interpolateHue(hueInterpolationMethod, r1.color[hueIndex], r2.color[hueIndex]);

            r1.color[hueIndex] = h1;
            r2.color[hueIndex] = h2;
        }

        combinedPercentage = r1.alpha + r2.alpha;
        progress = r2.alpha / combinedPercentage;

        if (progress === 0) {
            progress = 0.5;
        }

        mult1 = r1.color[3] ?? 1;
        mult2 = r2.color[3] ?? 1;
        mult = mult1 * r1.alpha + mult2 * r2.alpha;

        premult1 = [r1.color[0] * mult1 * r1.alpha, r1.color[1] * mult1 * r1.alpha, r1.color[2] * mult1 * r1.alpha];
        premult2 = [r2.color[0] * mult2 * r2.alpha, r2.color[1] * mult2 * r2.alpha, r2.color[2] * mult2 * r2.alpha];

        mixedPremult = [premult1[0] + premult2[0], premult1[1] + premult2[1], premult1[2] + premult2[2]];

        if (mult === 0) {
            r = { color: [0, 0, 0, 0], alpha: 0 };
        } else {
            r = {
                color: [mixedPremult[0] / mult, mixedPremult[1] / mult, mixedPremult[2] / mult],
                alpha: mult,
            };
        }

        // console.error({ r1, r2, r, premult1, mult1, premult2, mult2, mixedPremult, mult });

        stack.push(r);
    }

    const result = stack.pop() as { color: number[]; alpha: number };
    values = result.color as number[];
    values.length = 3;

    const alpha: number = result.alpha * (1 - leftOverPercentage);

    if (alpha !== 1) {
        values.push(alpha);
    }

    switch (colorSpace) {
        // the xyz colors are not converted to lch: the hdr colors would lose information, see convertColor()
        case "xyz":
        case "xyz-d65":
        case "xyz-d50":
            return valuesToken(
                arena,
                colorSpace === "xyz-d50" ? ColorType.XYZ_D50 : ColorType.XYZ_D65,
                values.slice(0, 3),
                values.length > 3 ? values[3] : null,
                colors.some((color: Token): boolean => isHdrColor(arena, color)),
            );

        case "srgb":
        case "srgb-linear":
        case "a98-rgb":
        case "rec2020":
        case "display-p3":
        case "display-p3-linear":
        case "prophoto-rgb": {
            const color: Token = arena.createColor(
                "color",
                ColorType.COLOR,
                [arena.createToken(EnumToken.IdenTokenType, colorSpace)].concat(
                    values.map((v: number) => arena.createToken(EnumToken.NumberTokenType, v)),
                ),
            );

            // inlined: arena.setUnitString(color, "col")
            arena.unit[color] = "col" == null ? 0 : arena.internString("col");
            return color;
        }

        // case "rgb":
        case "hsl":
        case "hwb":
        case "lab":
        case "lch":
        case "oklab":
        case "oklch":
            if (colorSpace === "hsl" || colorSpace === "hwb") {
                values[0] = ((values[0] % 360) + 360) % 360;
            } else if (colorSpace === "lch" || colorSpace === "oklch") {
                // @ts-ignore
                if (values[2] < 0) {
                    // @ts-ignore
                    values[2] += 360;
                } else if (values[2] > 360) {
                    // @ts-ignore
                    values[2] %= 360;
                }
            }

            const components: Token[] = values.map((v: number): Token =>
                arena.createToken(EnumToken.NumberTokenType, v),
            );

            if (colorSpace === "hsl") {
                arena.dataTypes[components[0]] = EnumToken.AngleTokenType;
                // inlined: arena.setUnitString(components[0], "deg")
                arena.unit[components[0]] = "deg" == null ? 0 : arena.internString("deg");
                arena.dataTypes[components[1]] = EnumToken.PercentageTokenType;
                arena.dataTypes[components[2]] = EnumToken.PercentageTokenType;
            }

            return arena.createColor(colorSpace, colorTypeOf(colorSpace) ?? ColorType.NONE, components);
    }

    return null;
}

/**
 * replace the powerless components of a color with `none`: the hue of a gray
 */
function processPowerlessComponents(arena: AstArena, color: Token): Token {
    let components: Token[] | null;
    let values: number[] | null;

    switch (arena.colorType[color]) {
        case ColorType.LCH:
        case ColorType.OKLCH:
            values =
                arena.colorType[color] === ColorType.LCH
                    ? getLCHComponents(arena, color)
                    : getOKLCHComponents(arena, color);
            components = getColorComponents(arena, color);
            if (values == null || values.length < 3 || components == null) {
                break;
            }

            const max = arena.colorType[color] === ColorType.LCH ? colorRange.lch.l[1] : colorRange.oklch.l[1];
            // https://www.w3.org/TR/css-color-4/#specifying-lab-lch
            // https://www.w3.org/TR/css-color-4/#specifying-oklab-oklch
            const epsilon = arena.colorType[color] === ColorType.LCH ? 0.0015 : 0.000004;

            if (values[0] < epsilon || (max - epsilon < values[0] && values[0] < max + epsilon)) {
                arena.resetToken(components[0], EnumToken.NumberTokenType, values[0] < epsilon ? 0 : max);
                arena.resetToken(components[1], EnumToken.IdenTokenType, "none");
                arena.resetToken(components[2], EnumToken.IdenTokenType, "none");

                setColorFlag(arena, components[1], EnumAstNodeStatus.PowerlessColorComponent);
                setColorFlag(arena, components[2], EnumAstNodeStatus.PowerlessColorComponent);
            } else if (values[1] < epsilon) {
                values[1] = 0;

                arena.resetToken(components[1], EnumToken.NumberTokenType, 0);
                arena.resetToken(components[2], EnumToken.IdenTokenType, "none");
                setColorFlag(arena, components[2], EnumAstNodeStatus.PowerlessColorComponent);
            }

            break;

        case ColorType.HSL:
        case ColorType.HWB:
            values = Object.values(
                (arena.colorType[color] === ColorType.HSL ? hslvalues(arena, color) : hwbvalues(arena, color)) ?? {},
            ) as number[];
            components = getColorComponents(arena, color);
            if (values == null || values.length < 3 || components == null) {
                break;
            }

            // https://www.w3.org/TR/css-color-4/#the-hsl-notation
            // https://www.w3.org/TR/css-color-4/#the-hwb-notation
            if (
                (arena.colorType[color] === ColorType.HSL && values[1] <= 0.001) ||
                (arena.colorType[color] === ColorType.HWB && values[1] + values[2] >= 99.999)
            ) {
                arena.resetToken(components[0], EnumToken.IdenTokenType, "none");
                setColorFlag(arena, components[0], EnumAstNodeStatus.PowerlessColorComponent);
            }

            break;
    }

    // console.error({ color: arena.tokens(color) ?? color, values });
    return color;
}

/**
 * add a flag to a color node
 */
function setColorFlag(arena: AstArena, token: Token, flag: EnumAstNodeStatus) {
    arena.flags[token] |= flag;
}
