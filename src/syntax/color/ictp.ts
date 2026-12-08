import { multiplyMatrix, pqDecode, pqEncode } from "./utils/pq.ts";

export const XYZ_TO_LMS_ICTCP = [
  [ 0.359283259012122,  0.697605114777950, -0.035891593232029],
  [-0.192080846370499,  1.100476797037432,  0.075374865851912],
  [ 0.007079784460748,  0.074839666218637,  0.843326545389877],
];

// the inverse of XYZ_TO_LMS_ICTCP
export const LMS_TO_XYZ_ICTCP = [
  [ 2.070152218389422, -1.3263473389671558,  0.20665104762940548],
  [ 0.3647385209748065,  0.6805660249472277, -0.04530454592203482],
  [-0.049747207535812826, -0.049260966696613666,  1.1880659249923036],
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

// absolute lms (cd/m²) -> ictcp
export function lmsToIctcp(lms: [number, number, number]): [number, number, number] {
  const lmsPQ = lms.map((v) => pqEncode(v, 10000));
  return multiplyMatrix(LMS_PQ_TO_ICTCP, lmsPQ as [number, number, number]) as [number, number, number];
}

// ictcp -> absolute lms (cd/m²)
export function ictcpToLms(ictcp: [number, number, number]): [number, number, number] {
  const lmsPQ = multiplyMatrix(ICTCP_TO_LMS_PQ, ictcp);
  return lmsPQ.map((v) => pqDecode(v, 10000)) as [number, number, number];
}
