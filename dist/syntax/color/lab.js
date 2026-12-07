/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { e, k, D50 } from '../constants.js';
import { getColorComponents } from './utils/components.js';
import { srgb2xyz_d65, XYZ_D50_to_D65 } from './xyz.js';
import { oklch2srgbvalues, cmyk2srgbvalues, hwb2srgbvalues, hsl2srgb, rgb2srgb, hex2srgbvalues, xyz2srgb } from './srgb.js';
import { getLCHComponents } from './lch.js';
import { getOKLABComponents, OKLab_to_XYZ } from './oklab.js';
import { color2srgbvalues, getNumber } from './color.js';
import { EnumToken, ColorType } from '../../ast/types.js';
import { XYZ_D65_to_D50 } from './xyzd50.js';

function hex2labToken(arena, token) {
    const values = hex2labvalues(arena, token);
    return values == null ? null : labToken(arena, values);
}
function rgb2labToken(arena, token) {
    const values = rgb2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function hsl2labToken(arena, token) {
    const values = hsl2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function hwb2labToken(arena, token) {
    const values = hwb2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function cmyk2labToken(arena, token) {
    const values = cmyk2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function lch2labToken(arena, token) {
    const values = lch2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function oklab2labToken(arena, token) {
    const values = oklab2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function oklch2labToken(arena, token) {
    const values = oklch2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function color2labToken(arena, token) {
    const values = color2labvalues(arena, token);
    if (values == null) {
        return null;
    }
    return labToken(arena, values);
}
function labToken(arena, values) {
    const chi = [
        arena.createToken(EnumToken.NumberTokenType, values[0]),
        arena.createToken(EnumToken.NumberTokenType, values[1]),
        arena.createToken(EnumToken.NumberTokenType, values[2]),
    ];
    if (values.length === 4) {
        chi.push(arena.createToken(EnumToken.LiteralTokenType, "/"), arena.createToken(EnumToken.PercentageTokenType, values[3] * 100));
    }
    return arena.createColor("lab", ColorType.LAB, chi);
}
// L: 0% = 0.0, 100% = 100.0
// for a and b: -100% = -125, 100% = 125
function hex2labvalues(arena, token) {
    let values = hex2srgbvalues(arena, token);
    // @ts-ignore
    return values == null ? null : srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function rgb2labvalues(arena, token) {
    const values = rgb2srgb(arena, token);
    // @ts-ignore
    return values == null ? null : srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function cmyk2labvalues(arena, token) {
    const values = cmyk2srgbvalues(arena, token);
    // @ts-ignore
    return values == null ? null : srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function hsl2labvalues(arena, token) {
    const values = hsl2srgb(arena, token);
    if (values == null) {
        return null;
    }
    // @ts-ignore
    return srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function hwb2labvalues(arena, token) {
    const values = hwb2srgbvalues(arena, token);
    if (values == null) {
        return null;
    }
    // @ts-ignore
    return srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function lch2labvalues(arena, token) {
    const values = getLCHComponents(arena, token);
    // @ts-ignore
    return values == null ? null : lchvalues2labvalues(values[0], values[1], values[2], values[3]);
}
function oklab2labvalues(arena, token) {
    let values = getOKLABComponents(arena, token);
    if (values == null) {
        return null;
    }
    values = OKLab_to_XYZ(values[0], values[1], values[2], values[3]);
    values = XYZ_D65_to_D50(values[0], values[1], values[2], values[3]);
    return xyz2lab(values[0], values[1], values[2], values[3]);
}
function oklch2labvalues(arena, token) {
    const values = oklch2srgbvalues(arena, token);
    if (values == null) {
        return null;
    }
    // @ts-ignore
    return srgb2labvalues(values[0], values[1], values[2], values[3]);
}
function color2labvalues(arena, token) {
    const val = color2srgbvalues(arena, token);
    if (val == null) {
        return null;
    }
    return srgb2labvalues(val[0], val[1], val[2], val[3]);
}
function srgb2labvalues(r, g, b, a) {
    let result = srgb2xyz_d65(r, g, b);
    result = xyz2lab(result[0], result[1], result[2]);
    // Fixes achromatic RGB colors having a _slight_ chroma due to floating-point errors
    // and approximated computations in sRGB <-> CIELab.
    // See: https://github.com/d3/d3-color/pull/46
    if (r === b && b === g) {
        result[1] = result[2] = 0;
    }
    if (a != null) {
        result.push(a);
    }
    return result;
}
function xyz2lab(x, y, z, a = null) {
    // Assuming XYZ is relative to D50, convert to CIE Lab
    // from CIE standard, which now defines these as a rational fraction
    // var e = 216/24389;  // 6^3/29^3
    // var k = 24389/27;   // 29^3/3^3
    // compute xyz, which is XYZ scaled relative to reference white
    const xyz = [x, y, z].map((value, i) => value / D50[i]);
    // now compute f
    const f = xyz.map((value) => (value > e ? Math.cbrt(value) : (k * value + 16) / 116));
    const result = [
        116 * f[1] - 16, // L
        500 * (f[0] - f[1]), // a
        200 * (f[1] - f[2]), // b
    ];
    // L in range [0,100]. For use in CSS, add a percent
    if (a != null && a !== 1) {
        result.push(a);
    }
    return result;
}
function lchvalues2labvalues(l, c, h, a = null) {
    // l, c * Math.cos(360 * h * Math.PI / 180), c * Math.sin(360 * h * Math.PI / 180
    const result = [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
    if (a != null) {
        result.push(a);
    }
    return result;
}
function getLABComponents(arena, token) {
    const components = getColorComponents(arena, token);
    if (components == null) {
        return null;
    }
    for (let i = 0; i < components.length; i++) {
        if (arena.dataTypes[components[i]] !== EnumToken.NumberTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.PercentageTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.AngleTokenType &&
            arena.dataTypes[components[i]] !== EnumToken.IdenTokenType) {
            return null;
        }
    }
    // @ts-ignore
    let t = components[0];
    // @ts-ignore
    const l = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 100 : 1);
    // @ts-ignore
    t = components[1];
    // @ts-ignore
    const a = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);
    // @ts-ignore
    t = components[2];
    // @ts-ignore
    const b = getNumber(arena, t) * (arena.dataTypes[t] === EnumToken.PercentageTokenType ? 125 : 1);
    // @ts-ignore
    t = components[3];
    // @ts-ignore
    const alpha = t == null ? 1 : getNumber(arena, t);
    const result = [l, a, b];
    if (alpha != null && alpha !== 1) {
        result.push(alpha);
    }
    return result;
}
// from https://www.w3.org/TR/css-color-4/#color-conversion-code
// D50 LAB
function Lab_to_sRGB(l, a, b) {
    const xyz_d50 = Lab_to_XYZ(l, a, b);
    // @ts-ignore
    const xyz_d65 = XYZ_D50_to_D65(xyz_d50[0], xyz_d50[1], xyz_d50[2]);
    // @ts-ignore
    return xyz2srgb(xyz_d65[0], xyz_d65[1], xyz_d65[2]);
}
// from https://www.w3.org/TR/css-color-4/#color-conversion-code
function Lab_to_XYZ(l, a, b) {
    // Convert Lab to D50-adapted XYZ
    // http://www.brucelindbloom.com/index.html?Eqn_RGB_XYZ_Matrix.html
    const k = 24389 / 27; // 29^3/3^3
    const e = 216 / 24389; // 6^3/29^3
    const f = [];
    // compute f, starting with the luminance-related term
    f[1] = (l + 16) / 116;
    f[0] = a / 500 + f[1];
    f[2] = f[1] - b / 200;
    // compute xyz
    const xyz = [
        Math.pow(f[0], 3) > e ? Math.pow(f[0], 3) : (116 * f[0] - 16) / k,
        l > k * e ? Math.pow((l + 16) / 116, 3) : l / k,
        Math.pow(f[2], 3) > e ? Math.pow(f[2], 3) : (116 * f[2] - 16) / k,
    ];
    // Compute XYZ by scaling xyz by reference white
    return xyz.map((value, i) => value * D50[i]);
}

export { Lab_to_XYZ, Lab_to_sRGB, cmyk2labToken, cmyk2labvalues, color2labToken, color2labvalues, getLABComponents, hex2labToken, hex2labvalues, hsl2labToken, hsl2labvalues, hwb2labToken, hwb2labvalues, lch2labToken, lch2labvalues, lchvalues2labvalues, oklab2labToken, oklab2labvalues, oklch2labToken, oklch2labvalues, rgb2labToken, rgb2labvalues, srgb2labvalues, xyz2lab };
