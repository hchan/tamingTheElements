import { hash01 } from './grim-fx';
import { TAU } from './tau';

/** The slow-plate painter split out of status-ring.ts (idea split-status-ring): constants, shared painter types and slowPlateExtras. Pure. */


/** Slow plate on a cold stage: desaturated teal / steel (frosted fill, rim, ice ticks, droplet glyph). Saturation stays under 0.6. */
export const SLOW_PLATE = { fill: 0x7f9fa8, rim: 0xa3bfc6, tick: 0xc4d6da, glyph: 0xd4e2e5 } as const;

/** Slow plate on a water floor: desaturated brass rim (contrasts with blue water) over a near-black underlay, pale half-opacity inner highlight, translucent brass fill, a dark outer outline, a baked inner shadow, ripple arcs (saturation stays under 0.6). */
export const SLOW_WATER = { edge: 0x2a2418, under: 0x14100a, hi: 0xd8c9a0, fill: 0x8a7444, ripple: 0xc2ad78, outline: 0x1c1a16, tick: 0xc8bc8a, wear: 0x3a3222 } as const;

export type Px = (ang: number, k?: number, lift?: number) => [number, number];
export type Arc = (a0: number, a1: number, n: number, k?: number, wob?: number, w?: number) => number[];
export type Add = (pts: readonly number[], ang: number, color: number, al: number, width: number, fill?: boolean, closed?: boolean) => void;
export type Mote = (x: number, y: number, r: number, al: number, ang: number, color?: number) => void;

/** SLOW over a painted plate: frosted translucent fill (under the hero), an outer rim, drifting ice/droplet ticks and a droplet-with-chevron glyph on the front edge (shape identifies the status, not only colour). */
export function slowPlateExtras(k: { px: Px; arc: Arc; add: Add; mote: Mote; t: number; reduced: boolean; rx: number; ry: number; cx: number; cy: number; water: boolean; id: number }): void {
  const { px, arc, add, mote, t, reduced, rx, ry, cx, cy, water, id } = k;
  if (water) {
    // Over light water the pale ring vanished: brass fill and a double-width dark brass edge with a soft noisy outline (static wobble), a thin dark outer line, a baked inner shadow, a half-opacity pale highlight and slow ripples.
    const wb = 1.6 / rx;
    add(arc(0, TAU, 28, 0.95).slice(0, 58), -1, SLOW_WATER.fill, 0.32, 0, true, true);
    add(arc(Math.PI, TAU, 24, 1.13, wb, 1), -1, SLOW_WATER.outline, 0.6, 1.5);
    add(arc(0, Math.PI, 24, 1.13, wb, 1), 1, SLOW_WATER.outline, 0.7, 1.5);
    add(arc(Math.PI, TAU, 24, 1.06, wb, 2), -1, SLOW_WATER.edge, 0.9, 3);
    add(arc(0, Math.PI, 24, 1.06, wb, 2), 1, SLOW_WATER.edge, 0.95, 3);
    add(arc(0, TAU, 28, 0.91, wb, 3).slice(0, 58), -1, SLOW_WATER.under, 0.3, 3, false, true);
    add(arc(Math.PI, TAU, 24, 0.99, wb, 4), -1, SLOW_WATER.hi, 0.3, 1.5);
    add(arc(0, Math.PI, 24, 0.99, wb, 4), 1, SLOW_WATER.hi, 0.38, 1.5);
    // Shape cue for greyscale: 12 light brass ticks (at least 2 x 6 px, scaled with the ring) standing out from the dark rim, 30 degrees apart, all equally lit.
    const tickLen = Math.max(6, rx * 0.16);
    for (let i = 0; i < 12; i++) {
      const ang = (i * TAU) / 12 + 0.26;
      const [x0, y0] = px(ang, 1.0);
      const nx = Math.cos(ang) / rx;
      const ny = Math.sin(ang) / ry;
      const nl = Math.sqrt(nx * nx + ny * ny);
      const lit = reduced ? 0.95 : 0.55 + 0.4 * Math.sin((((t * 0.004 + i / 12) % 1) * Math.PI)); // a slow travelling glint; reduced motion lights all 12 equally
      add([x0, y0, x0 + (nx / nl) * tickLen, y0 + (ny / nl) * tickLen], ang, SLOW_WATER.tick, lit, 2.5);
    }
    // Faint worn-metal noise: short dark specks along the rim (static, hashed).
    for (let i = 0; i < 10; i++) {
      const ang = hash01(id, 40 + i) * TAU;
      const [x, y] = px(ang, 1.06);
      add([x, y, x + 3, y + 0.5], ang, SLOW_WATER.wear, 0.3 + 0.3 * hash01(id, 60 + i), 1);
    }
    for (let i = 0; i < 3; i++) {
      const u = reduced ? i / 3 : (t * 0.004 + i / 3) % 1;
      const a0 = i * 2.1 + 0.4;
      add(arc(a0, a0 + 1.6, 12, 0.92 - u * 0.4), a0 + 0.8, SLOW_WATER.ripple, 0.7 * Math.sin(u * Math.PI), 1.5);
    }
    return;
  }
  add(arc(0, TAU, 28, 0.95).slice(0, 58), -1, SLOW_PLATE.fill, 0.28, 0, true, true);
  // Thin dark outer line so the pale plate reads on warm fire/earth floors.
  add(arc(Math.PI, TAU, 24, 1.11), -1, SLOW_WATER.outline, 0.6, 1.5);
  add(arc(0, Math.PI, 24, 1.11), 1, SLOW_WATER.outline, 0.7, 1.5);
  add(arc(Math.PI, TAU, 24, 1.06), -1, SLOW_PLATE.rim, 0.7, 2);
  add(arc(0, Math.PI, 24, 1.06), 1, SLOW_PLATE.rim, 0.85, 2.5);
  for (let i = 0; i < 6; i++) {
    const u = reduced ? 0.4 : (t * 0.006 + i / 6) % 1;
    const ang = 0.35 + i * 1.05;
    const [x, y] = px(ang, 1.12 - u * 0.1);
    const fade = Math.sin(u * Math.PI);
    if (i % 2 === 0) add([x - 2, y - 1, x + 2, y + 1], ang, SLOW_PLATE.tick, 0.8 * fade, 1.5);
    else mote(x, y + u * 3, 1.6, 0.9 * fade, ang, SLOW_PLATE.tick);
  }
  // Glyph: teardrop with a downward chevron, centred on the front edge.
  const gx = cx + rx * 0.62;
  const gy = cy + ry * 1.12 + 1;
  const drop = [gx, gy - 6, gx + 3.5, gy - 1, gx + 3, gy + 2, gx, gy + 3.5, gx - 3, gy + 2, gx - 3.5, gy - 1];
  add(drop, 1, SLOW_PLATE.glyph, 0.95, 1.5, true, true);
  add([gx - 3, gy + 6, gx, gy + 9, gx + 3, gy + 6], 1, SLOW_PLATE.glyph, 0.95, 1.5);
}
