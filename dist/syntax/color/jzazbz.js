/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
import { pqEncode, pqDecode, multiplyMatrix, JZAZBZ_PQ_EXPONENT } from './utils/pq.js';

/**
 * the constants of the jzazbz color space
 */
const JZ_PARAMS = {
    b: 1.15,
    g: 0.66,
    d: -0.56,
    d0: 1.6295499532821566e-11,
};
/**
 * xyz-d65 to the lms cone responses of jzazbz
 */
const XYZ_TO_LMS_JZ = [
    [0.41478972, 0.579999, 0.0146480],
    [-0.20151, 1.120649, 0.0531008],
    [-0.0166008, 0.264800, 0.6684799],
];
/**
 * the lms cone responses of jzazbz to xyz-d65
 */
const LMS_TO_XYZ_JZ = [
    [1.9242264357876067, -1.0047923125953657, 0.0376514040306180],
    [0.3503167620949991, 0.7264811939316552, -0.065384422948085],
    [-0.0909828109828475, -0.3127282905230739, 1.5227665613052603],
];
/**
 * the pq encoded lms cone responses to izazbz
 */
const LMS_PQ_TO_IZAZBZ = [
    [0.500000, 0.500000, 0.000000],
    [3.524000, -4.066708, 0.542708],
    [0.199076, 1.096799, -1.295875],
];
/**
 * izazbz to the pq encoded lms cone responses
 */
const IZAZBZ_TO_LMS_PQ = [
    [1.0, 0.1386050432715393, 0.0580473161561189],
    [1.0, -0.1386050432715393, -0.0580473161561189],
    [1.0, -0.0960192420263189, -0.811891896056039],
];
// absolute lms (cd/m²) -> jzazbz
/**
 * convert the lms cone responses to jzazbz
 */
function lmsToJzazbz(lms) {
    const lmsPQ = lms.map((v) => pqEncode(v, 10000, JZAZBZ_PQ_EXPONENT));
    const [iz, az, bz] = multiplyMatrix(LMS_PQ_TO_IZAZBZ, lmsPQ);
    const jz = ((1 + JZ_PARAMS.d) * iz) / (1 + JZ_PARAMS.d * iz) - JZ_PARAMS.d0;
    return [jz, az, bz];
}
// jzazbz -> absolute lms (cd/m²)
/**
 * convert jzazbz to the lms cone responses
 */
function jzazbzToLms([jz, az, bz]) {
    const jzOffset = jz + JZ_PARAMS.d0;
    const iz = jzOffset / (1 + JZ_PARAMS.d - JZ_PARAMS.d * jzOffset);
    const lmsPQ = multiplyMatrix(IZAZBZ_TO_LMS_PQ, [iz, az, bz]);
    return lmsPQ.map((v) => pqDecode(v, 10000, JZAZBZ_PQ_EXPONENT));
}

export { JZ_PARAMS, LMS_TO_XYZ_JZ, XYZ_TO_LMS_JZ, jzazbzToLms, lmsToJzazbz };
