import { HDR_REFERENCE_WHITE, multiplyMatrix, pqDecode, pqEncode } from "./utils/pq.ts";

const XYZ_TO_LMS_ICTCP = [
  [ 0.359283259012122,  0.697605114777950, -0.035891593232029],
  [-0.192080846370499,  1.100476797037432,  0.075374865851912],
  [ 0.007079784460748,  0.074839666218637,  0.843326545389877],
];

const LMS_TO_XYZ_ICTCP = [
  [ 2.070180056695614, -1.326456876103021,  0.206616006847855],
  [ 0.364988250032658,  0.680467362852235, -0.045421753075853],
  [-0.049595542238932, -0.049421161186757,  1.187995941732804],
];

const LMS_PQ_TO_ICTCP = [
  [ 0.500000000000000,  0.500000000000000,  0.000000000000000],
  [ 1.613769531250000, -3.323486328125000,  1.709716796875000],
  [ 4.378173828125000, -4.245605468750000, -0.132568359375000],
];

const ICTCP_TO_LMS_PQ = [
  [ 1.000000000000000,  0.008609037037933,  0.111029625003026],
  [ 1.000000000000000, -0.008609037037933, -0.111029625003026],
  [ 1.000000000000000,  0.560031335710679, -0.320627174987319],
];

// Relative xyz-d65 -> ictcp
export function xyzToIctcp(relXYZ: [number, number, number]): [number, number, number] {
  const absXYZ = relXYZ.map((v) => v * HDR_REFERENCE_WHITE);
  const lms = multiplyMatrix(XYZ_TO_LMS_ICTCP, absXYZ as [number, number, number]);
  const lmsPQ = lms.map((v) => pqEncode(v, 10000));
  return multiplyMatrix(LMS_PQ_TO_ICTCP, lmsPQ  as [number, number, number]) as [number, number, number];
}

// ictcp -> Relative xyz-d65
export function ictcpToXyz(ictcp: [number, number, number]): [number, number, number] {
  const lmsPQ = multiplyMatrix(ICTCP_TO_LMS_PQ, ictcp);
  const lms = lmsPQ.map((v) => pqDecode(v, 10000));
  const absXYZ = multiplyMatrix(LMS_TO_XYZ_ICTCP, lms as [number, number, number]);
  return absXYZ.map((v) => v / HDR_REFERENCE_WHITE) as [number, number, number];
}