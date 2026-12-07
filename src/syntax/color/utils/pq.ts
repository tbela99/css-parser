export const HDR_REFERENCE_WHITE = 203; // cd/m² (nits)

const PQ = {
  n: 2610 / (2 ** 14),
  m: 2523 / (2 ** 5),
  c1: 3424 / (2 ** 12),
  c2: 2413 / (2 ** 7),
  c3: 2392 / (2 ** 7),
  ninv: (2 ** 14) / 2610,
  minv: (2 ** 5) / 2523,
};

export function multiplyMatrix(m: number[][], [x, y, z]: [number, number, number]) {
  return [
    m[0][0] * x + m[0][1] * y + m[0][2] * z,
    m[1][0] * x + m[1][1] * y + m[1][2] * z,
    m[2][0] * x + m[2][1] * y + m[2][2] * z,
  ];
}

// Forward PQ (nits ->) with sign preservation
export function pqEncode(nits: number, peak: number = 10000) {
  const sign = nits < 0 ? -1 : 1;
  const yn = (Math.abs(nits) / peak) ** PQ.n;
  return sign * (((PQ.c1 + PQ.c2 * yn) / (1 + PQ.c3 * yn)) ** PQ.m);
}

// Inverse PQ ([0, 1] -> nits) with sign preservation
export function pqDecode(val: number, peak: number = 10000) {
  const sign = val < 0 ? -1 : 1;
  const vm = Math.abs(val) ** PQ.minv;
  const num = Math.max(vm - PQ.c1, 0);
  const denom = PQ.c2 - PQ.c3 * vm;
  return sign * ((num / denom) ** PQ.ninv) * peak;
}