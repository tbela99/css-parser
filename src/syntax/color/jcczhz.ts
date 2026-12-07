import { jzazbzToXyz, xyzToJzazbz } from "./jzazbz.ts";

const ACHROMATIC_EPSILON = 1e-6;

// jzazbz -> jzczhz
export function jzazbzToJzczhz([jz, az, bz]: [number, number, number]): [number, number, number] {
  const cz = Math.hypot(az, bz);
  let hz = 0;

  // Treat near-zero chroma as powerless/achromatic hue (0 deg)
  if (cz > ACHROMATIC_EPSILON) {
    hz = (Math.atan2(bz, az) * 180) / Math.PI;
    if (hz < 0) hz += 360;
  }

  return [jz, cz, hz];
}

// jzczhz -> jzazbz
export function jzczhzToJzazbz([jz, cz, hz]: [number, number, number]): [number, number, number] {
  const rad = (hz * Math.PI) / 180;
  const az = cz * Math.cos(rad);
  const bz = cz * Math.sin(rad);
  return [jz, az, bz];
}

// Convenience wrappers to/from Relative xyz-d65
export const xyzToJzczhz = (relXYZ: [number, number, number]) => jzazbzToJzczhz(xyzToJzazbz(relXYZ));
export const jzczhzToXyz = (jzczhz: [number, number, number]) => jzazbzToXyz(jzczhzToJzazbz(jzczhz));
