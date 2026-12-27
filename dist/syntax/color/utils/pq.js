/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
/**
 * the luminance of the hdr reference white, in cd/m²
 */
const HDR_REFERENCE_WHITE = 203; // cd/m² (nits)
/**
 * the constants of the pq transfer function (SMPTE ST 2084)
 */
const PQ = {
    n: 2610 / (2 ** 14),
    m: 2523 / (2 ** 5),
    c1: 3424 / (2 ** 12),
    c2: 2413 / (2 ** 7),
    c3: 2392 / (2 ** 7),
    ninv: (2 ** 14) / 2610,
};
/**
 * multiply a matrix by a vector
 */
function multiplyMatrix(m, [x, y, z]) {
    return [
        m[0][0] * x + m[0][1] * y + m[0][2] * z,
        m[1][0] * x + m[1][1] * y + m[1][2] * z,
        m[2][0] * x + m[2][1] * y + m[2][2] * z,
    ];
}
/**
 * the exponent of the pq curve of jzazbz: `1.7 × 2523 / 2⁵`, the standard pq curve uses `2523 / 2⁵`
 */
const JZAZBZ_PQ_EXPONENT = (1.7 * 2523) / 2 ** 5;
// Forward PQ (nits ->) with sign preservation. m: the exponent of the curve, see JZAZBZ_PQ_EXPONENT
/**
 * encode a luminance with the pq transfer function
 */
function pqEncode(nits, peak = 10000, m = PQ.m) {
    const sign = nits < 0 ? -1 : 1;
    const yn = (Math.abs(nits) / peak) ** PQ.n;
    return sign * (((PQ.c1 + PQ.c2 * yn) / (1 + PQ.c3 * yn)) ** m);
}
// Inverse PQ ([0, 1] -> nits) with sign preservation. m: the exponent of the curve, see JZAZBZ_PQ_EXPONENT
/**
 * decode a pq value to a luminance
 */
function pqDecode(val, peak = 10000, m = PQ.m) {
    const sign = val < 0 ? -1 : 1;
    const vm = Math.abs(val) ** (1 / m);
    const num = Math.max(vm - PQ.c1, 0);
    const denom = PQ.c2 - PQ.c3 * vm;
    return sign * ((num / denom) ** PQ.ninv) * peak;
}

export { HDR_REFERENCE_WHITE, JZAZBZ_PQ_EXPONENT, multiplyMatrix, pqDecode, pqEncode };
