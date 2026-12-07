const HDR_REFERENCE_WHITE = 203; // cd/m² (nits)
const REC2100_TO_XYZ_D65 = [
  [0.6369580483012911, 0.1446169035862084, 0.1688809751641721],
  [0.2627002120112670, 0.6779980715188710, 0.0593017164698620],
  [0.0000000000000000, 0.0280726930490874, 1.0609850577107909],
];

const XYZ_D65_TO_REC2100 = [
  [ 1.7166511879712674, -0.3556707837763923, -0.2533662813736597],
  [-0.6666843518324892,  1.6164812366349395,  0.0157685458139111],
  [ 0.0176398574453108, -0.0427706132578085,  0.9421031212354738],
];

export function linearrec2100toxyzvalues([r, g, b]: [number, number, number]): [number, number, number] {
  return REC2100_TO_XYZ_D65.map(
    ([m0, m1, m2]) => m0 * r + m1 * g + m2 * b
  ) as [number, number, number];
}

// 1. rec2100-linear -> xyz-d65
export function rec2100LinearToXYZValues(rgb: [number, number, number]): [number, number, number] {
  return linearrec2100toxyzvalues(rgb);
}

// 2. rec2100-pq -> xyz-d65
export function rec2100pqToXYZValues(rgb: [number, number, number]): [number, number, number] {
  const ninv = (2 ** 14) / 2610;
  const minv = (2 ** 5) / 2523;
  const c1 = 3424 / (2 ** 12);
  const c2 = 2413 / (2 ** 7);
  const c3 = 2392 / (2 ** 7);

  const linearRGB = rgb.map((val) => {
    const sign = val < 0 ? -1 : 1;
    const v = Math.abs(val);
    const num = Math.max((v ** minv) - c1, 0);
    const denom = c2 - (c3 * (v ** minv));
    const normalized = (num / denom) ** ninv; // [0, 1] where 1 = 10,000 nits
    return sign * (normalized * 10000) / HDR_REFERENCE_WHITE;
  }) as [number, number, number];

  return linearrec2100toxyzvalues(linearRGB) as [number, number, number];
}

// 3. rec2100-hlg -> xyz-d65
export function rec2100HlgToXYZValues(rgb: [number, number, number]): [number, number, number] {
  const a = 0.17883277;
  const b = 0.28466892; // 1 - 4a
  const c = 0.55991073; // 0.5 - a * ln(4a)
  const scale = 3.7743; // Anchors 0.75 HLG (diffuse white) to 1.0 linear

  const linearRGB = rgb.map((val) => {
    const sign = val < 0 ? -1 : 1;
    const v = Math.abs(val);
    const linear = v <= 0.5
      ? ((v ** 2) / 3) * scale
      : ((Math.exp((v - c) / a) + b) / 12) * scale;
    return sign * linear;
  }) as [number, number, number]    ;

  return linearrec2100toxyzvalues(linearRGB);
}


export function xyzToLinearRec2100([x, y, z    ]: [number, number, number]): [number, number, number] {
  return XYZ_D65_TO_REC2100.map(
    ([m0, m1, m2]) => m0 * x + m1 * y + m2 * z
  ) as [number, number, number];
}

// 1. xyz-d65 -> rec2100-linear
export function xyzToRec2100Linear(xyz: [number, number, number]): [number, number, number] {
  return xyzToLinearRec2100(xyz);
}

// 2. xyz-d65 -> rec2100-pq
export function xyzToRec2100Pq(xyz: [number, number, number]): [number, number, number] {
  const n = 2610 / (2 ** 14);
  const m = 2523 / (2 ** 5);
  const c1 = 3424 / (2 ** 12);
  const c2 = 2413 / (2 ** 7);
  const c3 = 2392 / (2 ** 7);

  const linearRGB = xyzToLinearRec2100(xyz);

  return linearRGB.map((val) => {
    const sign = val < 0 ? -1 : 1;
    const v = Math.abs(val);
    // Convert from 203-nit reference white scale to [0, 1] (where 1 = 10,000 nits)
    const normalized = (v * HDR_REFERENCE_WHITE) / 10000;
    const yn = normalized ** n;
    const pq = ((c1 + c2 * yn) / (1 + c3 * yn)) ** m;
    return sign * pq;
  }) as [number, number, number];
}

// 3. xyz-d65 -> rec2100-hlg
export function xyzToRec2100Hlg(xyz: [number, number, number]): [number, number, number] {
  const a = 0.17883277;
  const b = 0.28466892; // 1 - 4a
  const c = 0.55991073; // 0.5 - a * ln(4a)
  const scale = 3.7743; // Anchors 1.0 linear (203 nits) to 0.75 HLG

  const linearRGB = xyzToLinearRec2100(xyz);

  return linearRGB.map((val) => {
    const sign = val < 0 ? -1 : 1;
    const v = Math.abs(val) / scale;
    const hlg = v <= 1 / 12
      ? Math.sqrt(3 * v)
      : a * Math.log(12 * v - b) + c;
    return sign * hlg;
  }) as [number, number, number];
}

