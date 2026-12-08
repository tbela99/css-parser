/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.5.0
	License: MIT
 */
import { pqEncode, multiplyMatrix, pqDecode } from './utils/pq.js';

const XYZ_TO_LMS_ICTCP = [
    [0.359283259012122, 0.697605114777950, -0.035891593232029],
    [-0.192080846370499, 1.100476797037432, 0.075374865851912],
    [0.007079784460748, 0.074839666218637, 0.843326545389877],
];
// the inverse of XYZ_TO_LMS_ICTCP
const LMS_TO_XYZ_ICTCP = [
    [2.070152218389422, -1.3263473389671558, 0.20665104762940548],
    [0.3647385209748065, 0.6805660249472277, -0.04530454592203482],
    [-0.049747207535812826, -0.049260966696613666, 1.1880659249923036],
];
const LMS_PQ_TO_ICTCP = [
    [0.500000000000000, 0.500000000000000, 0.000000000000000],
    [1.613769531250000, -3.323486328125, 1.709716796875000],
    [4.378173828125000, -4.24560546875, -0.132568359375],
];
const ICTCP_TO_LMS_PQ = [
    [1.000000000000000, 0.008609037037933, 0.111029625003026],
    [1.000000000000000, -0.008609037037933, -0.111029625003026],
    [1.000000000000000, 0.560031335710679, -0.320627174987319],
];
// absolute lms (cd/m²) -> ictcp
function lmsToIctcp(lms) {
    const lmsPQ = lms.map((v) => pqEncode(v, 10000));
    return multiplyMatrix(LMS_PQ_TO_ICTCP, lmsPQ);
}
// ictcp -> absolute lms (cd/m²)
function ictcpToLms(ictcp) {
    const lmsPQ = multiplyMatrix(ICTCP_TO_LMS_PQ, ictcp);
    return lmsPQ.map((v) => pqDecode(v, 10000));
}

export { LMS_TO_XYZ_ICTCP, XYZ_TO_LMS_ICTCP, ictcpToLms, lmsToIctcp };
