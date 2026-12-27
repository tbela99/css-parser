/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { ColorType } from '../../ast/types.js';
import { D50 } from '../constants.js';
import { hslvalues2srgbvalues, hwb2srgb } from './srgb.js';
import { srgb2hslvalues } from './hsl.js';
import { srgb2hwb } from './hwb.js';
import { srgb2cmykvalues } from './cmyk.js';
import { XYZ_D65_TO_REC2100, REC2100_TO_XYZ_D65, linearToPq, pqToLinear, linearToHlg, hlgToLinear } from './rec2100.js';
import { JZ_PARAMS, XYZ_TO_LMS_JZ, LMS_TO_XYZ_JZ, lmsToJzazbz, jzazbzToLms } from './jzazbz.js';
import { lmsToIctcp, ictcpToLms } from './ictp.js';
import { HDR_REFERENCE_WHITE } from './utils/pq.js';

// the conversion of the color values between the color spaces. xyz-d65 is the hub: it does not lose information
// (the values are not clamped, the out of gamut and the hdr values are kept).
//
// every color space has an anchor: a linear color space whose values are converted to xyz-d65 with a matrix
// (`srgb-linear` for `srgb`, `hsl`, `hwb` and `device-cmyk`, `xyz-d50` for `lab` and `lch`, the lms of oklab for `oklab`
// and `oklch`). a color space is converted to its anchor and from its anchor with one function (`lch` to `xyz-d50`
// computes lab and xyz in the same function). the conversion between two anchors is one matrix, precomputed from
// their matrices (`display-p3-linear` to `srgb-linear` is `XYZ_TO_LINEAR_SRGB × LINEAR_P3_TO_XYZ`): a conversion is
// one function, one matrix and one function.
//
// the color spaces of a family are converted without their anchor: `hsl` to `hwb` goes through `srgb`, `lch` to `lab`
// does not go through `xyz-d50`
// the chroma below which the hue is powerless: css color 4 (lch, oklch) and css color hdr 1 (jzczhz)
/**
 * the lch chroma under which the hue is powerless
 */
const LCH_POWERLESS_CHROMA = 0.0015;
/**
 * the oklch chroma under which the hue is powerless
 */
const OKLCH_POWERLESS_CHROMA = 0.000004;
/**
 * the jzczhz chroma under which the hue is powerless
 */
const JZCZHZ_POWERLESS_CHROMA = 0.0000026;
// the matrices of the anchors: their values to xyz-d65 and xyz-d65 to their values
// https://www.w3.org/TR/css-color-4/#color-conversion-code
/**
 * the identity matrix
 */
const IDENTITY = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
];
/**
 * linear srgb to xyz-d65
 */
const LINEAR_SRGB_TO_XYZ = [
    [0.4123907992659595, 0.35758433938387796, 0.1804807884018343],
    [0.21263900587151036, 0.7151686787677559, 0.07219231536073371],
    [0.01933081871559185, 0.11919477979462599, 0.9505321522496606],
];
/**
 * xyz-d65 to linear srgb
 */
const XYZ_TO_LINEAR_SRGB = [
    [12831 / 3959, -329 / 214, -1974 / 3959],
    [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
    [705 / 12673, -2585 / 12673, 705 / 667],
];
/**
 * linear display-p3 to xyz-d65
 */
const LINEAR_P3_TO_XYZ = [
    [608311 / 1250200, 189793 / 714400, 198249 / 1000160],
    [35783 / 156275, 247089 / 357200, 198249 / 2500400],
    [0, 32229 / 714400, 5220557 / 5000800],
];
/**
 * xyz-d65 to linear display-p3
 */
const XYZ_TO_LINEAR_P3 = [
    [446124 / 178915, -333277 / 357830, -72051 / 178915],
    [-14852 / 17905, 63121 / 35810, 423 / 17905],
    [11844 / 330415, -50337 / 660830, 316169 / 330415],
];
/**
 * linear a98-rgb to xyz-d65
 */
const LINEAR_A98_TO_XYZ = [
    [573536 / 994567, 263643 / 1420810, 187206 / 994567],
    [591459 / 1989134, 6239551 / 9945670, 374412 / 4972835],
    [53769 / 1989134, 351524 / 4972835, 4929758 / 4972835],
];
/**
 * xyz-d65 to linear a98-rgb
 */
const XYZ_TO_LINEAR_A98 = [
    [1829569 / 896150, -506331 / 896150, -308931 / 896150],
    [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
    [16779 / 1248040, -147721 / 1248040, 1266979 / 1248040],
];
// bradford chromatic adaptation (css color 4). the two matrices are the inverse of each other
/**
 * xyz-d50 to xyz-d65
 */
const D50_TO_D65 = [
    [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
    [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
    [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];
/**
 * xyz-d65 to xyz-d50
 */
const D65_TO_D50 = [
    [1.0479297925449969, 0.022946870601609652, -0.05019226628920524],
    [0.02962780877005599, 0.9904344267538799, -0.017073799063418826],
    [-0.009243040646204504, 0.015055191490298152, 0.7518742814281371],
];
// prophoto-rgb is relative to d50
/**
 * linear prophoto-rgb to xyz-d50
 */
const LINEAR_PROPHOTO_TO_XYZ_D50 = [
    [0.7977666449006423, 0.1351812974005331, 0.0313477341283922],
    [0.2880748288194013, 0.7118352342418731, 0.0000899369387256],
    [0, 0, 0.8251046025104602],
];
/**
 * xyz-d50 to linear prophoto-rgb
 */
const XYZ_D50_TO_LINEAR_PROPHOTO = [
    [1.3457868816471585, -0.2555720873797946, -0.0511018649755453],
    [-0.5446307051249019, 1.5082477428451466, 0.0205274474364214],
    [0, 0, 1.2119675456389452],
];
// oklab: xyz-d65 to lms and lms to xyz-d65 (the anchor), lms (cube root) to oklab and oklab to lms (cube root)
/**
 * the lms cone responses of oklab to xyz-d65
 */
const OKLAB_LMS_TO_XYZ = [
    [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
    [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
    [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
];
/**
 * xyz-d65 to the lms cone responses of oklab
 */
const XYZ_TO_OKLAB_LMS = [
    [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
    [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
    [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
];
/**
 * oklab to its non linear lms cone responses
 */
const OKLAB_TO_OKLAB_LMS = [
    [1.0, 0.3963377773761749, 0.2158037573099136],
    [1.0, -0.1055613458156586, -0.0638541728258133],
    [1.0, -0.0894841775298119, -1.2914855480194092],
];
/**
 * the non linear lms cone responses to oklab
 */
const OKLAB_LMS_TO_OKLAB = [
    [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
    [1.9779985324311684, -2.42859224204858, 0.450593709617411],
    [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
];
// jzazbz: the blue pre-compensation of xyz (linear) and its inverse
/**
 * the precompensation applied to xyz-d65 before the conversion to jzazbz
 */
const JZ_PRECOMPENSATION = [
    [JZ_PARAMS.b, 0, 1 - JZ_PARAMS.b],
    [1 - JZ_PARAMS.g, JZ_PARAMS.g, 0],
    [0, 0, 1],
];
/**
 * the inverse of {@link JZ_PRECOMPENSATION}
 */
const JZ_PRECOMPENSATION_INVERSE = [
    [1 / JZ_PARAMS.b, 0, (JZ_PARAMS.b - 1) / JZ_PARAMS.b],
    [
        (JZ_PARAMS.g - 1) / (JZ_PARAMS.g * JZ_PARAMS.b),
        1 / JZ_PARAMS.g,
        ((JZ_PARAMS.g - 1) * (JZ_PARAMS.b - 1)) / (JZ_PARAMS.g * JZ_PARAMS.b),
    ],
    [0, 0, 1],
];
// cie lab constants
/**
 * the κ constant of the CIE standard
 */
const LAB_K = 24389 / 27; // 29^3/3^3
/**
 * the ε constant of the CIE standard
 */
const LAB_E = 216 / 24389; // 6^3/29^3
// rec2020 transfer function (itu-r bt.2020)
/**
 * the α constant of the rec2020 transfer function
 */
const REC2020_ALPHA = 1.09929682680944;
/**
 * the β constant of the rec2020 transfer function
 */
const REC2020_BETA = 0.018053968510807;
// the polar color spaces: degrees to radians
/**
 * the radians of a degree
 */
const RADIANS = Math.PI / 180;
/**
 * the product of two 3×3 matrices
 * @param a
 * @param b
 */
function multiply(a, b) {
    return a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
}
/**
 * a matrix multiplied by a number
 * @param matrix
 * @param factor
 */
function scale(matrix, factor) {
    return matrix.map((row) => row.map((value) => value * factor));
}
/**
 * the value of a vector by a matrix
 * @param m
 * @param v
 */
function transform(m, v) {
    return [
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    ];
}
// the transfer functions of the rgb color spaces: they keep the sign of the values (the values out of the gamut)
/**
 * a srgb or display-p3 channel to linear light
 */
function srgbToLinear(value) {
    const abs = Math.abs(value);
    return abs <= 0.04045 ? value / 12.92 : (Math.sign(value) || 1) * Math.pow((abs + 0.055) / 1.055, 2.4);
}
/**
 * linear light to a srgb or display-p3 channel
 */
function linearToSrgb(value) {
    const abs = Math.abs(value);
    return abs > 0.0031308 ? (Math.sign(value) || 1) * (1.055 * Math.pow(abs, 1 / 2.4) - 0.055) : 12.92 * value;
}
/**
 * an a98-rgb channel to linear light
 */
function a98ToLinear(value) {
    return (value < 0 ? -1 : 1) * Math.pow(Math.abs(value), 563 / 256);
}
/**
 * linear light to an a98-rgb channel
 */
function linearToA98(value) {
    return (value < 0 ? -1 : 1) * Math.pow(Math.abs(value), 256 / 563);
}
/**
 * a prophoto-rgb channel to linear light
 */
function prophotoToLinear(value) {
    const abs = Math.abs(value);
    return abs >= 16 / 512 ? Math.sign(value) * Math.pow(abs, 1.8) : value / 16;
}
/**
 * linear light to a prophoto-rgb channel
 */
function linearToProphoto(value) {
    const abs = Math.abs(value);
    return abs >= 1 / 512 ? Math.sign(value) * Math.pow(abs, 1 / 1.8) : 16 * value;
}
/**
 * a rec2020 channel to linear light
 */
function rec2020ToLinear(value) {
    const abs = Math.abs(value);
    return abs < REC2020_BETA * 4.5
        ? value / 4.5
        : (value < 0 ? -1 : 1) * Math.pow((abs + REC2020_ALPHA - 1) / REC2020_ALPHA, 1 / 0.45);
}
/**
 * linear light to a rec2020 channel
 */
function linearToRec2020(value) {
    const abs = Math.abs(value);
    return abs > REC2020_BETA
        ? (value < 0 ? -1 : 1) * (REC2020_ALPHA * Math.pow(abs, 0.45) - (REC2020_ALPHA - 1))
        : 4.5 * value;
}
/**
 * a transfer function applied to the three channels
 * @param transfer
 */
function channels(transfer) {
    return (values) => [transfer(values[0]), transfer(values[1]), transfer(values[2])];
}
/**
 * the hue of a polar color space, in degrees. the hue is powerless (0) when the chroma is not above the threshold of
 * the color space: the floating point errors of the matrices give the grays a chroma (about 1e-16) and a random hue,
 * and `atan2(0, -0)` is 180
 * @param a
 * @param b
 * @param chroma
 * @param powerless the chroma below which the hue is powerless
 */
function hue(a, b, chroma, powerless) {
    if (chroma <= powerless) {
        return 0;
    }
    const h = (Math.atan2(b, a) * 180) / Math.PI;
    return h < 0 ? h + 360 : h;
}
// the fused conversions of the color spaces to their anchor and from their anchor
/**
 * lab, or lch (polar), to xyz-d50
 * @param polar
 */
function labToXyzD50(polar) {
    return (values) => {
        const l = values[0];
        const a = polar ? values[1] * Math.cos(values[2] * RADIANS) : values[1];
        const b = polar ? values[1] * Math.sin(values[2] * RADIANS) : values[2];
        const f1 = (l + 16) / 116;
        const f0 = a / 500 + f1;
        const f2 = f1 - b / 200;
        return [
            (f0 ** 3 > LAB_E ? f0 ** 3 : (116 * f0 - 16) / LAB_K) * D50[0],
            (l > LAB_K * LAB_E ? f1 ** 3 : l / LAB_K) * D50[1],
            (f2 ** 3 > LAB_E ? f2 ** 3 : (116 * f2 - 16) / LAB_K) * D50[2],
        ];
    };
}
/**
 * xyz-d50 to lab, or lch (polar)
 * @param polar
 */
function xyzD50ToLab(polar) {
    return (values) => {
        const x = values[0] / D50[0];
        const y = values[1] / D50[1];
        const z = values[2] / D50[2];
        const f0 = x > LAB_E ? Math.cbrt(x) : (LAB_K * x + 16) / 116;
        const f1 = y > LAB_E ? Math.cbrt(y) : (LAB_K * y + 16) / 116;
        const f2 = z > LAB_E ? Math.cbrt(z) : (LAB_K * z + 16) / 116;
        const a = 500 * (f0 - f1);
        const b = 200 * (f1 - f2);
        if (!polar) {
            return [116 * f1 - 16, a, b];
        }
        const chroma = Math.sqrt(a * a + b * b);
        return [116 * f1 - 16, chroma, hue(a, b, chroma, LCH_POWERLESS_CHROMA)];
    };
}
/**
 * oklab, or oklch (polar), to the lms of oklab
 * @param polar
 */
function oklabToLms(polar) {
    const m = OKLAB_TO_OKLAB_LMS;
    return (values) => {
        const l = values[0];
        const a = polar ? values[1] * Math.cos(values[2] * RADIANS) : values[1];
        const b = polar ? values[1] * Math.sin(values[2] * RADIANS) : values[2];
        return [
            (m[0][0] * l + m[0][1] * a + m[0][2] * b) ** 3,
            (m[1][0] * l + m[1][1] * a + m[1][2] * b) ** 3,
            (m[2][0] * l + m[2][1] * a + m[2][2] * b) ** 3,
        ];
    };
}
/**
 * the lms of oklab to oklab, or oklch (polar)
 * @param polar
 */
function lmsToOklab(polar) {
    const m = OKLAB_LMS_TO_OKLAB;
    return (values) => {
        const l = Math.cbrt(values[0]);
        const mm = Math.cbrt(values[1]);
        const s = Math.cbrt(values[2]);
        const a = m[1][0] * l + m[1][1] * mm + m[1][2] * s;
        const b = m[2][0] * l + m[2][1] * mm + m[2][2] * s;
        const lightness = m[0][0] * l + m[0][1] * mm + m[0][2] * s;
        if (!polar) {
            return [lightness, a, b];
        }
        const chroma = Math.sqrt(a * a + b * b);
        return [lightness, chroma, hue(a, b, chroma, OKLCH_POWERLESS_CHROMA)];
    };
}
/**
 * jzczhz to the lms of jzazbz
 * @param values
 */
function jzczhzToLms(values) {
    return jzazbzToLms([
        values[0],
        values[1] * Math.cos(values[2] * RADIANS),
        values[1] * Math.sin(values[2] * RADIANS),
    ]);
}
/**
 * the lms of jzazbz to jzczhz
 * @param values
 */
function lmsToJzczhz(values) {
    const [jz, az, bz] = lmsToJzazbz(values);
    const cz = Math.sqrt(az * az + bz * bz);
    return [jz, cz, hue(az, bz, cz, JZCZHZ_POWERLESS_CHROMA)];
}
/**
 * device-cmyk to srgb
 * @param values cyan, magenta, yellow, black: 0 to 1
 */
function cmykToSrgb(values) {
    const k = values[3];
    const mul = 1 - k;
    return [
        1 - Math.min(1, values[0] * mul + k),
        1 - Math.min(1, values[1] * mul + k),
        1 - Math.min(1, values[2] * mul + k),
    ];
}
/**
 * the matrices of the anchors: their values to xyz-d65 and xyz-d65 to their values, by anchor index
 */
const anchorMatrices = [];
/**
 * the conversion matrix between two anchors (`from × anchors + to`), precomputed when the anchors are defined
 */
const anchorConversions = [];
/**
 * the color spaces, by color type
 */
const colorSpaces = new Map();
/**
 * define a linear color space: its values are converted to xyz-d65 with a matrix
 * @param name
 * @param toXyz
 * @param fromXyz
 */
function anchor(name, toXyz, fromXyz) {
    const index = anchorMatrices.length;
    const same = (values) => values;
    anchorMatrices.push([toXyz, fromXyz]);
    return { name, anchor: index, toAnchor: same, fromAnchor: same, family: null };
}
/**
 * define a color space converted to an anchor and from an anchor with one function
 * @param name
 * @param anchor
 * @param toAnchor
 * @param fromAnchor
 * @param family
 */
function space(name, anchor, toAnchor, fromAnchor, family = null) {
    return { name, anchor: anchor.anchor, toAnchor, fromAnchor, family };
}
// the anchors
/**
 * the xyz-d65 color space
 */
const xyzD65 = anchor("xyz-d65", IDENTITY, IDENTITY);
/**
 * the xyz-d50 color space
 */
const xyzD50 = anchor("xyz-d50", D50_TO_D65, D65_TO_D50);
/**
 * the linear srgb color space
 */
const srgbLinear = anchor("srgb-linear", LINEAR_SRGB_TO_XYZ, XYZ_TO_LINEAR_SRGB);
/**
 * the linear display-p3 color space
 */
const displayP3Linear = anchor("display-p3-linear", LINEAR_P3_TO_XYZ, XYZ_TO_LINEAR_P3);
/**
 * the linear a98-rgb color space
 */
const a98Linear = anchor("a98-rgb-linear", LINEAR_A98_TO_XYZ, XYZ_TO_LINEAR_A98);
/**
 * the linear prophoto-rgb color space
 */
const prophotoLinear = anchor("prophoto-rgb-linear", multiply(D50_TO_D65, LINEAR_PROPHOTO_TO_XYZ_D50), multiply(XYZ_D50_TO_LINEAR_PROPHOTO, D65_TO_D50));
// rec2020 and rec2100 share their primaries: `1` is the sdr white of rec2020 and the hdr reference white of rec2100
/**
 * the linear rec2100 and rec2020 color space
 */
const rec2100Linear = anchor("rec2100-linear", REC2100_TO_XYZ_D65, XYZ_D65_TO_REC2100);
// the lms (cone response) color spaces of oklab, jzazbz and ictcp are linear. the lms of jzazbz and ictcp are absolute
// (cd/m², the hdr reference white is 203): the blue pre-compensation of jzazbz is part of its matrix
/**
 * the lms color space of oklab
 */
const oklabLms = anchor("oklab-lms", OKLAB_LMS_TO_XYZ, XYZ_TO_OKLAB_LMS);
/**
 * the lms color space of jzazbz
 */
const jzazbzLms = anchor("jzazbz-lms", scale(multiply(JZ_PRECOMPENSATION_INVERSE, LMS_TO_XYZ_JZ), 1 / HDR_REFERENCE_WHITE), scale(multiply(XYZ_TO_LMS_JZ, JZ_PRECOMPENSATION), HDR_REFERENCE_WHITE));
// the absolute xyz-d65 (cd/m²) to the lms of ictcp (ITU-R BT.2100, with the crosstalk matrix), see ictp.ts
/**
 * xyz-d65 to the lms cone responses of ictcp
 */
const XYZ_TO_LMS_ICTCP = [
    [0.359283259012122, 0.697605114777950, -0.035891593232029],
    [-0.192080846370499, 1.100476797037432, 0.075374865851912],
    [0.007079784460748, 0.074839666218637, 0.843326545389877],
];
// the inverse of XYZ_TO_LMS_ICTCP
/**
 * the lms cone responses of ictcp to xyz-d65
 */
const LMS_TO_XYZ_ICTCP = [
    [2.070152218389422, -1.3263473389671558, 0.20665104762940548],
    [0.3647385209748065, 0.6805660249472277, -0.04530454592203482],
    [-0.049747207535812826, -0.049260966696613666, 1.1880659249923036],
];
/**
 * the lms color space of ictcp
 */
const ictcpLms = anchor("ictcp-lms", scale(LMS_TO_XYZ_ICTCP, 1 / HDR_REFERENCE_WHITE), scale(XYZ_TO_LMS_ICTCP, HDR_REFERENCE_WHITE));
// the conversion matrices between the anchors
for (let from = 0; from < anchorMatrices.length; from++) {
    for (let to = 0; to < anchorMatrices.length; to++) {
        anchorConversions[from * anchorMatrices.length + to] =
            from === to
                ? IDENTITY
                : from === xyzD65.anchor
                    ? anchorMatrices[to][1]
                    : to === xyzD65.anchor
                        ? anchorMatrices[from][0]
                        : multiply(anchorMatrices[to][1], anchorMatrices[from][0]);
    }
}
// the families
/**
 * the color spaces converted through srgb, without the linear light
 */
const srgbFamily = (toSrgb, fromSrgb) => ({
    name: "srgb",
    toFamily: toSrgb,
    fromFamily: fromSrgb,
});
/**
 * the values are not converted
 */
const same = (values) => values;
/**
 * convert the rectangular channels (l, a, b) to the polar channels (l, c, h)
 */
const toPolar = (powerless) => (values) => {
    const chroma = Math.sqrt(values[1] ** 2 + values[2] ** 2);
    return [values[0], chroma, hue(values[1], values[2], chroma, powerless)];
};
/**
 * convert the polar channels (l, c, h) to the rectangular channels (l, a, b)
 */
const fromPolar = (values) => [
    values[0],
    values[1] * Math.cos(values[2] * RADIANS),
    values[1] * Math.sin(values[2] * RADIANS),
];
/**
 * hsl to srgb
 */
const hslToSrgb = (values) => hslvalues2srgbvalues(values[0], values[1], values[2]);
/**
 * srgb to hsl
 */
const srgbToHsl = (values) => srgb2hslvalues(values[0], values[1], values[2]);
/**
 * hwb to srgb
 */
const hwbToSrgb = (values) => hwb2srgb(values[0], values[1], values[2]).slice(0, 3);
/**
 * srgb to hwb
 */
const srgbToHwb = (values) => srgb2hwb(values[0], values[1], values[2]);
/**
 * srgb to cmyk
 */
const srgbToCmyk = (values) => srgb2cmykvalues(values[0], values[1], values[2]);
/**
 * the srgb channels to linear light
 */
const decodeSrgb = channels(srgbToLinear);
/**
 * linear light to the srgb channels
 */
const encodeSrgb = channels(linearToSrgb);
// the rgb color spaces
/**
 * the srgb color space
 */
const srgb = space("srgb", srgbLinear, decodeSrgb, encodeSrgb, srgbFamily(same, same));
/**
 * the display-p3 color space
 */
const displayP3 = space("display-p3", displayP3Linear, decodeSrgb, encodeSrgb);
/**
 * the a98-rgb color space
 */
const a98 = space("a98-rgb", a98Linear, channels(a98ToLinear), channels(linearToA98));
/**
 * the prophoto-rgb color space
 */
const prophoto = space("prophoto-rgb", prophotoLinear, channels(prophotoToLinear), channels(linearToProphoto));
/**
 * the rec2020 color space
 */
const rec2020 = space("rec2020", rec2100Linear, channels(rec2020ToLinear), channels(linearToRec2020));
/**
 * the rec2100-pq color space
 */
const rec2100Pq = space("rec2100-pq", rec2100Linear, channels(pqToLinear), channels(linearToPq));
/**
 * the rec2100-hlg color space
 */
const rec2100Hlg = space("rec2100-hlg", rec2100Linear, channels(hlgToLinear), channels(linearToHlg));
// the color spaces computed from srgb
/**
 * the hsl color space
 */
const hsl = space("hsl", srgbLinear, (values) => decodeSrgb(hslToSrgb(values)), (values) => srgbToHsl(encodeSrgb(values)), srgbFamily(hslToSrgb, srgbToHsl));
/**
 * the hwb color space
 */
const hwb = space("hwb", srgbLinear, (values) => decodeSrgb(hwbToSrgb(values)), (values) => srgbToHwb(encodeSrgb(values)), srgbFamily(hwbToSrgb, srgbToHwb));
/**
 * the device-cmyk color space
 */
const cmyk = space("device-cmyk", srgbLinear, (values) => decodeSrgb(cmykToSrgb(values)), (values) => srgbToCmyk(encodeSrgb(values)), srgbFamily(cmykToSrgb, srgbToCmyk));
// the lab color spaces
/**
 * the lab color space
 */
const lab = space("lab", xyzD50, labToXyzD50(false), xyzD50ToLab(false), {
    name: "lab",
    toFamily: same,
    fromFamily: same,
});
/**
 * the lch color space
 */
const lch = space("lch", xyzD50, labToXyzD50(true), xyzD50ToLab(true), {
    name: "lab",
    toFamily: fromPolar,
    fromFamily: toPolar(LCH_POWERLESS_CHROMA),
});
/**
 * the oklab color space
 */
const oklab = space("oklab", oklabLms, oklabToLms(false), lmsToOklab(false), {
    name: "oklab",
    toFamily: same,
    fromFamily: same,
});
/**
 * the oklch color space
 */
const oklch = space("oklch", oklabLms, oklabToLms(true), lmsToOklab(true), {
    name: "oklab",
    toFamily: fromPolar,
    fromFamily: toPolar(OKLCH_POWERLESS_CHROMA),
});
// the hdr color spaces (css-color-hdr-1)
/**
 * the jzazbz color space
 */
const jzazbz = space("jzazbz", jzazbzLms, (values) => jzazbzToLms(values), (values) => lmsToJzazbz(values), { name: "jzazbz", toFamily: same, fromFamily: same });
/**
 * the jzczhz color space
 */
const jzczhz = space("jzczhz", jzazbzLms, jzczhzToLms, lmsToJzczhz, {
    name: "jzazbz",
    toFamily: fromPolar,
    fromFamily: toPolar(JZCZHZ_POWERLESS_CHROMA),
});
/**
 * the ictcp color space
 */
const ictcp = space("ictcp", ictcpLms, (values) => ictcpToLms(values), (values) => lmsToIctcp(values));
for (const [types, colorSpace] of [
    [[ColorType.RGB, ColorType.HEX, ColorType.LIT, ColorType.SRGB], srgb],
    [[ColorType.SRGB_LINEAR], srgbLinear],
    [[ColorType.DISPLAY_P3], displayP3],
    [[ColorType.DISPLAY_P3_LINEAR], displayP3Linear],
    [[ColorType.A98_RGB], a98],
    [[ColorType.PROPHOTO_RGB], prophoto],
    [[ColorType.REC2020], rec2020],
    [[ColorType.XYZ_D65], xyzD65],
    [[ColorType.XYZ_D50], xyzD50],
    [[ColorType.HSL], hsl],
    [[ColorType.HWB], hwb],
    [[ColorType.DEVICE_CMYK], cmyk],
    [[ColorType.LAB], lab],
    [[ColorType.LCH], lch],
    [[ColorType.OKLAB], oklab],
    [[ColorType.OKLCH], oklch],
    [[ColorType.REC2100_PQ], rec2100Pq],
    [[ColorType.REC2100_HLG], rec2100Hlg],
    [[ColorType.REC2100_LINEAR], rec2100Linear],
    [[ColorType.JZAZBZ], jzazbz],
    [[ColorType.JZCZHZ], jzczhz],
    [[ColorType.ICTCP], ictcp],
]) {
    for (const type of types) {
        colorSpaces.set(type, colorSpace);
    }
}
/**
 * true if the values of a color type can be converted, see {@link convertValues}
 * @param type
 */
function isConvertibleColorType(type) {
    return colorSpaces.has(type);
}
/**
 * convert the channels of a color from a color space to another one, through xyz-d65 (see the top of the file). the
 * values are not clamped, they are rounded to 12 decimals. the alpha is not converted: it is not part of the channels
 *
 * - the rgb color spaces: the channels are 0 to 1 (`rgb()`, the hex and the named colors are srgb)
 * - hsl and hwb: the hue in degrees, the other channels 0 to 100
 * - device-cmyk: 4 channels, 0 to 1
 * - lab, lch, oklab, oklch, jzazbz, jzczhz, ictcp: their values (the hue in degrees)
 *
 * ```ts
 * convertValues(ColorType.DISPLAY_P3, ColorType.SRGB, [1, 0, 0]); // [1.0930664, -0.226742, -0.1501346]
 * ```
 * @param from
 * @param to
 * @param values
 * @returns null if a color type cannot be converted
 */
function convertValues(from, to, values) {
    const source = colorSpaces.get(from);
    const target = colorSpaces.get(to);
    if (source === undefined || target === undefined) {
        return null;
    }
    if (source === target) {
        return values.slice();
    }
    // the color spaces of a family: `hsl` to `hwb` goes through `srgb`
    if (source.family !== null && target.family !== null && source.family.name === target.family.name) {
        return target.family.fromFamily(source.family.toFamily(values));
    }
    // the anchor of the source, one matrix to the anchor of the target, the target
    const matrix = anchorConversions[source.anchor * anchorMatrices.length + target.anchor];
    const linear = source.toAnchor(values);
    return target.fromAnchor(matrix === IDENTITY ? linear : transform(matrix, linear));
}

export { convertValues, isConvertibleColorType };
