/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { evaluate } from '../../ast/math/expression.js';
import { ColorType, EnumToken, EnumAstNodeStatus } from '../../ast/types.js';
import { hdrColorTypes, colorFuncColorSpace } from '../constants.js';
import { rgb2RgbToken, srgb2rgb } from './rgb.js';
import { hslToken } from './hsl.js';
import { hwbvalues, hwbToken } from './hwb.js';
import { getLABComponents, labToken } from './lab.js';
import { getLCHComponents, lchToken } from './lch.js';
import { getOKLABComponents, oklabToken } from './oklab.js';
import { getOKLCHComponents, oklchToken } from './oklch.js';
import { cmyktoken } from './cmyk.js';
import { getColorComponents } from './utils/components.js';
import { hslvalues, rgb2srgb, hex2srgbvalues } from './srgb.js';
import { colorMix } from './color-mix.js';
import { reduceHexValue, hexToken } from './hex.js';
import { parseRelativeColorComponents } from './relative-color.js';
import { isColor, isIdentColor } from '../syntax.js';
import { trimArray } from '../../validation/match.js';
import { alpha } from './alpha.js';
import { equalsIgnoreCase } from '../../parser/utils/text.js';
import { isHdrColor, colorTypeOf, colorTypeName } from './utils/color-type.js';
import { convertValues, isConvertibleColorType } from './hub.js';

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
function convertColor(arena, token, to) {
    // the color is invalid (`rgb(300 0 0 / 2 3)`), or it cannot be converted (`rgb(var(--a) 0 0)`, `rgb(from
    // currentcolor r g b)`), see isColor(). the hdr colors are converted to xyz-d65 and to the other hdr color spaces
    // only: they do not lose information, the conversion to the other color spaces would clamp the values
    if (!isColor(arena, token) || (to !== ColorType.XYZ_D65 && !hdrColorTypes.has(to) && isHdrColor(arena, token))) {
        return null;
    }
    if (arena.colorType[token] === ColorType.SYS ||
        arena.colorType[token] === ColorType.DPSYS ||
        (isIdentColor(arena, token) && "currentcolor" === arena.resolveString(arena.stringValue[token]))) {
        return token;
    }
    if (arena.colorType[token] === ColorType.ALPHA) {
        const args = arena
            .tokens(token)
            .filter((token) => arena.dataTypes[token] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[token] !== EnumToken.CommentTokenType);
        if (args.length > 1 &&
            arena.dataTypes[args[args.length - 2]] === EnumToken.LiteralTokenType &&
            "/" === arena.resolveString(arena.stringValue[args[args.length - 2]])) {
            args.splice(args.length - 2, 1);
        }
        let values = trimArray(arena, args.slice(1));
        const result = alpha(arena, values[0], values[1]);
        if (result == null) {
            return null;
        }
        token = result;
    }
    if (arena.colorType[token] === ColorType.COLOR_MIX && to !== ColorType.COLOR_MIX) {
        const children = arena.tokens(token).reduce((acc, t) => {
            if (arena.dataTypes[t] === EnumToken.CommaTokenType) {
                acc.push([]);
            }
            else if (arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
                arena.dataTypes[t] !== EnumToken.CommentTokenType) {
                acc[acc.length - 1].push(t);
            }
            return acc;
        }, [[]]);
        const result = colorMix(arena, ...children.flat(2));
        if (result == null) {
            return null;
        }
        token = result;
    }
    if (arena.resolveString(arena.unit[token]) === "rel" &&
        ["rgb", "hsl", "hwb", "lab", "lch", "oklab", "oklch", "color"].some((t) => equalsIgnoreCase(t, arena.resolveString(arena.stringValue[token])))) {
        const chi = getColorComponents(arena, token);
        const offset = arena.resolveString(arena.stringValue[token]) === "color" ? 2 : 1;
        if (chi != null) {
            // @ts-ignore
            const color = chi[1];
            const components = parseRelativeColorComponents(arena, equalsIgnoreCase(arena.resolveString(arena.stringValue[token]), "color")
                ? arena.resolveString(arena.stringValue[chi[offset]])
                : arena.resolveString(arena.stringValue[token]), color, chi[offset + 1], chi[offset + 2], chi[offset + 3], chi[offset + 4]);
            if (components == null) {
                return null;
            }
            const name = arena.resolveString(arena.stringValue[token]);
            const tk = arena.createColor(name, colorTypeOf(name) ?? ColorType.NONE, name === "color" ? [arena.clone(chi[offset])] : []);
            const seen = new Set();
            for (const t of Object.values(components)) {
                // a component token may be used more than once: rgb(from #ff0 r g r)
                // inlined: arena.take(t)
                arena.appendToken(tk, seen.has(t) ? arena.clone(t, true) : arena.parents[t] === 0 ? t : arena.clone(t, true));
                seen.add(t);
            }
            arena.copyLocation(tk, token);
            token = tk;
        }
    }
    if (arena.colorType[token] === to) {
        if (arena.colorType[token] === ColorType.HEX || arena.colorType[token] === ColorType.LIT) {
            const value = arena.resolveString(arena.stringValue[token]);
            const val = reduceHexValue(value);
            // the shortest form is a new token: the color is not modified, it may be rendered again with other options
            // (`convertColor: false` renders it as it is written)
            if (val !== value) {
                const tk = arena.createColor(val, val[0] === "#" ? ColorType.HEX : ColorType.LIT);
                arena.copyLocation(tk, token);
                return tk;
            }
        }
        return token;
    }
    if (arena.colorType[token] === ColorType.COLOR) {
        const colorSpace = arena.findToken(token, (arena, t) => arena.dataTypes[t] !== EnumToken.WhitespaceTokenType &&
            arena.dataTypes[t] !== EnumToken.CommentTokenType);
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
    const color = colorValues(arena, token);
    if (color == null) {
        return null;
    }
    const values = convertValues(color.type, to, color.values);
    return values == null
        ? null
        : valuesToken(arena, to, values, color.alpha, hdrColorTypes.has(color.type) || hdrColorTypes.has(to));
}
/**
 * clamp a value between two bounds
 */
function minmax(value, min, max) {
    return value < min ? min : value > max ? max : value;
}
/**
 * the value of 100% of the channels of the hdr color functions (css-color-hdr-1)
 */
const hdrPercentages = new Map([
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
function colorValues(arena, token) {
    let values = null;
    let type = arena.colorType[token];
    let alpha = null;
    switch (type) {
        case ColorType.LIT:
        case ColorType.HEX:
            values = hex2srgbvalues(arena, token);
            type = ColorType.SRGB;
            break;
        case ColorType.RGB: {
            const components = getColorComponents(arena, token);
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
            const components = getColorComponents(arena, token);
            if (components == null || components.length < 4) {
                return null;
            }
            values = components.map((component) => getNumber(arena, component));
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
            const components = getColorComponents(arena, token);
            const percentages = hdrPercentages.get(type);
            if (components == null || components.length < 3) {
                return null;
            }
            values = components.map((component, index) => index === 2 && type === ColorType.JZCZHZ
                ? getAngle(arena, component) * 360
                : getNumber(arena, component) *
                    (index < 3 && arena.dataTypes[component] === EnumToken.PercentageTokenType
                        ? percentages[index]
                        : 1));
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
function colorFunctionValues(arena, token) {
    const components = getColorComponents(arena, token);
    if (components == null || components.length < 4) {
        return null;
    }
    const colorSpace = components.shift();
    const values = [];
    for (let component of components) {
        if (arena.dataTypes[component] === EnumToken.MathFunctionTokenType) {
            const result = evaluate(arena, [component]);
            if (result.length !== 1) {
                return null;
            }
            component = result[0];
        }
        if (arena.dataTypes[component] !== EnumToken.NumberTokenType &&
            arena.dataTypes[component] !== EnumToken.PercentageTokenType &&
            (arena.dataTypes[component] !== EnumToken.IdenTokenType ||
                !equalsIgnoreCase(arena.resolveString(arena.stringValue[component]), "none"))) {
            return null;
        }
        values.push(getNumber(arena, component));
    }
    const space = arena.resolveString(arena.lowerStringId(arena.stringValue[colorSpace]));
    const alpha = values.length > 3 ? values[3] : null;
    // the lab and lch color spaces: the channels have the ranges of lab(), oklab(), lch() and oklch()
    if (space === "lab" || space === "oklab" || space === "lch" || space === "oklch") {
        const ok = space === "oklab" || space === "oklch";
        const polar = space === "lch" || space === "oklch";
        // the value of 100% of each channel: lightness, a / chroma, b
        const scale = (index, percentage) => values[index] * (arena.dataTypes[components[index]] === EnumToken.PercentageTokenType ? percentage : 1);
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
    const type = colorTypeOf(space);
    return type == null || !isConvertibleColorType(type) ? null : { type, values: values.slice(0, 3), alpha };
}
/**
 * the color of the channels of a color space
 * @param arena
 * @param to the color type of the color
 * @param values the channels, see {@link convertValues}
 * @param alpha
 */
function valuesToken(arena, to, values, alpha, hdr = false) {
    // the alpha is kept when it is not 1
    const withAlpha = alpha == null || alpha === 1 ? values : values.concat(alpha);
    switch (to) {
        case ColorType.HEX:
        case ColorType.LIT: {
            let hex = "#";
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
    const chi = values.map((value) => {
        const channel = arena.createToken(EnumToken.NumberTokenType, value);
        // a color converted from or to an hdr color space is rendered with more precision, see hdrColorPrecision
        if (hdr) {
            arena.flags[channel] |= EnumAstNodeStatus.HdrPrecision;
        }
        return channel;
    });
    if (alpha != null && alpha !== 1) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, alpha * 100));
    }
    const colorSpace = colorTypeName(to);
    // the color functions: `jzazbz()`, `jzczhz()`, `ictcp()`
    if (!colorFuncColorSpace.includes(colorSpace) && !hdrColorTypes.has(to)) {
        return null;
    }
    return colorFuncColorSpace.includes(colorSpace) ||
        to === ColorType.REC2100_PQ ||
        to === ColorType.REC2100_HLG ||
        to === ColorType.REC2100_LINEAR
        ? arena.createColor("color", ColorType.COLOR, [arena.createToken(EnumToken.IdenTokenType, colorSpace)].concat(chi))
        : arena.createColor(colorSpace, to, chi);
}
/**
 * numeric value of a number, percentage, fraction or `none` token. percentages are divided by 100
 * @param arena
 * @param token
 */
function getNumber(arena, token) {
    const typ = arena.dataTypes[token];
    if (typ === EnumToken.IdenTokenType && arena.resolveString(arena.stringValue[token]) === "none") {
        return 0;
    }
    let val;
    const fraction = arena.getFraction(token);
    if (fraction !== 0) {
        val = arena.numericValue[arena.firstChild[fraction]] / arena.numericValue[arena.lastChild[fraction]];
    }
    else {
        val = arena.numericValue[token];
    }
    return typ === EnumToken.PercentageTokenType ? val / 100 : val;
}
/**
 * convert angle to turn
 * @param arena
 * @param token
 */
function getAngle(arena, token) {
    const typ = arena.dataTypes[token];
    if (typ === EnumToken.IdenTokenType) {
        if (arena.resolveString(arena.stringValue[token]) === "none") {
            return 0;
        }
    }
    const val = getNumber(arena, token);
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

export { colorValues, convertColor, getAngle, getNumber, minmax, valuesToken };
