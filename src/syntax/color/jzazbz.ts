import { HDR_REFERENCE_WHITE, multiplyMatrix, pqDecode, pqEncode } from "./utils/pq.ts";

const JZ_PARAMS = {
  b: 1.15,
  g: 0.66,
  d: -0.56,
  d0: 1.6295499532821566e-11,
};

const XYZ_TO_LMS_JZ = [
  [ 0.41478972, 0.579999,   0.0146480],
  [-0.2015100,  1.120649,   0.0531008],
  [-0.0166008,  0.264800,   0.6684799],
];

const LMS_TO_XYZ_JZ = [
  [ 1.9242264357876067, -1.0047923125953657,  0.0376514040306180],
  [ 0.3503167620949991,  0.7264811939316552, -0.0653844229480850],
  [-0.0909828109828475, -0.3127282905230739,  1.5227665613052603],
];

const LMS_PQ_TO_IZAZBZ = [
  [ 0.500000,  0.500000,  0.000000],
  [ 3.524000, -4.066708,  0.542708],
  [ 0.199076,  1.096799, -1.295875],
];

const IZAZBZ_TO_LMS_PQ = [
  [ 1.0,  0.1386050432715393,  0.0580473161561189],
  [ 1.0, -0.1386050432715393, -0.0580473161561189],
  [ 1.0, -0.0960192420263189, -0.8118918960560390],
];

// Relative xyz-d65 -> jzazbz
export function xyzToJzazbz(relXYZ: [number, number, number]): [number, number, number] {
  const [x, y, z] = relXYZ.map((v) => v * HDR_REFERENCE_WHITE);

  // 1. Blue pre-compensation
  const xp = JZ_PARAMS.b * x - (JZ_PARAMS.b - 1) * z;
  const yp = JZ_PARAMS.g * y - (JZ_PARAMS.g - 1) * x;

  // 2. LMS -> PQ
  const lms = multiplyMatrix(XYZ_TO_LMS_JZ, [xp, yp, z]);
  const lmsPQ = lms.map((v) => pqEncode(v, 10000));

  // 3. Intermediate Iz, az, bz -> Final Jz
  const [iz, az, bz] = multiplyMatrix(LMS_PQ_TO_IZAZBZ, lmsPQ as [number, number, number]);
  const jz = ((1 + JZ_PARAMS.d) * iz) / (1 + JZ_PARAMS.d * iz) - JZ_PARAMS.d0;

  return [jz, az, bz];
}

// jzazbz -> Relative xyz-d65
export function jzazbzToXyz([jz, az, bz]: [number, number, number]): [number, number, number] {
  // 1. Recover Iz -> LMS PQ -> Linear LMS
  const jzOffset = jz + JZ_PARAMS.d0;
  const iz = jzOffset / (1 + JZ_PARAMS.d - JZ_PARAMS.d * jzOffset);
  const lmsPQ = multiplyMatrix(IZAZBZ_TO_LMS_PQ, [iz, az, bz] as [number, number, number]);
  const lms = lmsPQ.map((v) => pqDecode(v, 10000));

  // 2. Reverse LMS -> Reverse blue pre-compensation
  const [xp, yp, z] = multiplyMatrix(LMS_TO_XYZ_JZ, lms as [number, number, number]);
  const x = (xp + (JZ_PARAMS.b - 1) * z) / JZ_PARAMS.b;
  const y = (yp + (JZ_PARAMS.g - 1) * x) / JZ_PARAMS.g;

  return [x, y, z].map((v) => v / HDR_REFERENCE_WHITE) as [number, number, number];
}