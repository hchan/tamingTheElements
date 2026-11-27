// Rig baker: Q14 sine table and Q16 fixed-point affine matrices (split from bake-rig.ts; pure move).

// round(16384 * sin(d degrees)), d = 0..90; a literal so no host maths is involved (the tests check it against Math.sin).
// prettier-ignore
const SIN_Q14 = [0,286,572,857,1143,1428,1713,1997,2280,2563,2845,3126,3406,3686,3964,4240,4516,4790,5063,5334,5604,5872,6138,6402,6664,6924,7182,7438,7692,7943,8192,8438,8682,8923,9162,9397,9630,9860,10087,10311,10531,10749,10963,11174,11381,11585,11786,11982,12176,12365,12551,12733,12911,13085,13255,13421,13583,13741,13894,14044,14189,14330,14466,14598,14726,14849,14968,15082,15191,15296,15396,15491,15582,15668,15749,15826,15897,15964,16026,16083,16135,16182,16225,16262,16294,16322,16344,16362,16374,16382,16384];
export const Q = 65536;
const tab = (d: number): number => (SIN_Q14[d] ?? 0) * 4;
/** sin of integer degrees in Q16. */
export function sinQ16(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  return d <= 90 ? tab(d) : d <= 180 ? tab(180 - d) : d <= 270 ? -tab(d - 180) : -tab(360 - d);
}
export const cosQ16 = (deg: number): number => sinQ16(deg + 90);

/** Affine [a b tx; c d ty], every entry an integer in Q16. All products stay below 2^53, so the arithmetic is exact. */
export type Mat = readonly [number, number, number, number, number, number];
export const rq = (x: number): number => Math.round(x / Q);
export const mul = (A: Mat, B: Mat): Mat => [
  rq(A[0] * B[0] + A[1] * B[3]),
  rq(A[0] * B[1] + A[1] * B[4]),
  rq(A[0] * B[2] + A[1] * B[5]) + A[2],
  rq(A[3] * B[0] + A[4] * B[3]),
  rq(A[3] * B[1] + A[4] * B[4]),
  rq(A[3] * B[2] + A[4] * B[5]) + A[5],
];

export interface Pose {
  readonly rot: number;
  readonly dx: number;
  readonly dy: number;
  /** Scale in 1/10000 (curve percent times offset percent). */
  readonly sx: number;
  readonly sy: number;
}
/** T(x + dx, y + dy) * R(rot) * S(sx, sy); x, y in art px. */
export const trs = (p: Pose, x: number, y: number): Mat => [
  Math.round((cosQ16(p.rot) * p.sx) / 10000),
  Math.round((-sinQ16(p.rot) * p.sy) / 10000),
  (x + p.dx) * Q,
  Math.round((sinQ16(p.rot) * p.sx) / 10000),
  Math.round((cosQ16(p.rot) * p.sy) / 10000),
  (y + p.dy) * Q,
];
export const IDENT: Mat = [Q, 0, 0, 0, Q, 0];
/** M applied to a Q16 point. */
export const xf = (M: Mat, x: number, y: number): [number, number] => [rq(M[0] * x + M[1] * y) + M[2], rq(M[3] * x + M[4] * y) + M[5]];
