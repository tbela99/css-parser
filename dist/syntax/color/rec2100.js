/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { pqEncode, HDR_REFERENCE_WHITE, pqDecode } from './utils/pq.js';

/**
 * linear rec2100 (the rec2020 primaries) to xyz-d65. `1` is the hdr reference white (203 cd/m²)
 */
const REC2100_TO_XYZ_D65 = [
    [0.6369580483012911, 0.1446169035862084, 0.1688809751641721],
    [0.262700212011267, 0.677998071518871, 0.059301716469862],
    [0.0, 0.0280726930490874, 1.0609850577107909],
];
/**
 * xyz-d65 to linear rec2100, the inverse of {@link REC2100_TO_XYZ_D65}
 */
const XYZ_D65_TO_REC2100 = [
    [1.7166511879712674, -0.3556707837763923, -0.2533662813736597],
    [-0.6666843518324892, 1.6164812366349395, 0.0157685458139111],
    [0.0176398574453108, -0.0427706132578085, 0.9421031212354738],
];
// the hlg constants (itu-r bt.2100)
/**
 * the a constant of the hlg transfer function
 */
const HLG_A = 0.17883277;
/**
 * the b constant of the hlg transfer function
 */
const HLG_B = 0.28466892; // 1 - 4a
/**
 * the c constant of the hlg transfer function
 */
const HLG_C = 0.55991073; // 0.5 - a * ln(4a)
// anchors 0.75 hlg (diffuse white) to 1.0 linear
/**
 * the scale of the hlg linear light: the hdr reference white is 1
 */
const HLG_SCALE = 3.7743;
/**
 * a rec2100-pq channel to linear light: `1` is the hdr reference white, the sign is kept
 * @param value
 */
function pqToLinear(value) {
    return pqDecode(value, 10000) / HDR_REFERENCE_WHITE;
}
/**
 * a linear light channel (`1` is the hdr reference white) to rec2100-pq, the sign is kept
 * @param value
 */
function linearToPq(value) {
    return pqEncode(value * HDR_REFERENCE_WHITE, 10000);
}
/**
 * a rec2100-hlg channel to linear light: `1` is the hdr reference white, the sign is kept
 * @param value
 */
function hlgToLinear(value) {
    const sign = value < 0 ? -1 : 1;
    const v = Math.abs(value);
    return sign * (v <= 0.5 ? (v * v) / 3 : (Math.exp((v - HLG_C) / HLG_A) + HLG_B) / 12) * HLG_SCALE;
}
/**
 * a linear light channel (`1` is the hdr reference white) to rec2100-hlg, the sign is kept
 * @param value
 */
function linearToHlg(value) {
    const sign = value < 0 ? -1 : 1;
    const v = Math.abs(value) / HLG_SCALE;
    return sign * (v <= 1 / 12 ? Math.sqrt(3 * v) : HLG_A * Math.log(12 * v - HLG_B) + HLG_C);
}

export { REC2100_TO_XYZ_D65, XYZ_D65_TO_REC2100, hlgToLinear, linearToHlg, linearToPq, pqToLinear };
