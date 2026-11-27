// Rig baker: the nearest-neighbour frame renderer (split from bake-rig.ts; pure move).
import type { Image } from './png-lite';
import { cosQ16, mul, Q, sinQ16, type Mat } from './bake-rig-math';
import type { Channel, Placed, RigAction } from './bake-rig-types';

/** Composites the parts of one frame: world = parent world * T(at + d) * R(rot) * S(sx, sy); inverse-mapped nearest neighbour. */
export function renderFrame(placed: readonly Placed[], curves: RigAction['curves'], f: number, FRAME: number): Image {
  const data = new Uint8Array(FRAME * FRAME * 4);
  const world = new Map<string, Mat>();
  const byId = new Map(placed.map((p) => [p.part.id, p]));
  const worldOf = (p: Placed): Mat => {
    const memo = world.get(p.part.id);
    if (memo !== undefined) return memo;
    const c = curves?.[p.part.id];
    const ch = (k: Channel, def: number): number => c?.[k]?.[f] ?? def;
    const [rot, sx, sy] = [ch('rot', 0), ch('sx', 100), ch('sy', 100)];
    const local: Mat = [
      Math.round((cosQ16(rot) * sx) / 100),
      Math.round((-sinQ16(rot) * sy) / 100),
      (p.at[0] + ch('dx', 0)) * Q,
      Math.round((sinQ16(rot) * sx) / 100),
      Math.round((cosQ16(rot) * sy) / 100),
      (p.at[1] + ch('dy', 0)) * Q,
    ];
    const parent = p.part.parent === undefined ? undefined : byId.get(p.part.parent);
    const w = parent === undefined ? local : mul(worldOf(parent), local);
    world.set(p.part.id, w);
    return w;
  };
  const order = placed.map((p, i) => ({ p, i })).sort((x, y) => x.p.z - y.p.z || x.i - y.i);
  for (const { p } of order) {
    const [a, b, tx, c, d, ty] = worldOf(p);
    if (p.hide) continue;
    const det = a * d - b * c;
    if (det === 0) continue;
    const { width: iw, height: ih, data: src } = p.img;
    for (let Y = 0; Y < FRAME; Y++)
      for (let X = 0; X < FRAME; X++) {
        const vx = X * Q + Q / 2 - tx;
        const vy = Y * Q + Q / 2 - ty;
        const u = Math.floor((d * vx - b * vy) / det) + p.pivot[0];
        const v = Math.floor((a * vy - c * vx) / det) + p.pivot[1];
        if (u < 0 || v < 0 || u >= iw || v >= ih) continue;
        const s = (v * iw + u) * 4;
        const sa = src[s + 3] ?? 0;
        if (sa === 0) continue;
        const o = (Y * FRAME + X) * 4;
        if (sa === 255) {
          data.set(src.subarray(s, s + 4), o);
          continue;
        }
        const da = data[o + 3] ?? 0;
        const oa = sa * 255 + da * (255 - sa);
        for (let k = 0; k < 3; k++) data[o + k] = Math.round(((src[s + k] ?? 0) * sa * 255 + (data[o + k] ?? 0) * da * (255 - sa)) / oa);
        data[o + 3] = Math.round(oa / 255);
      }
  }
  return { width: FRAME, height: FRAME, data };
}
