import type { Box } from '../views/hero-scale';
import { tri } from '../views/pose-anim';
import type { IdleElement, IdleLook } from '../platform/idle-look';
import { hash01 } from './grim-fx';
import { LineKind, LINE_STRIDE, DIRS } from './idle-aura-look';
import type { IdleCtx } from './idle-aura-look';

/** Values idleLines derives once and hands to the per-element generators. */
export interface LineCtx {
  readonly cap: number;
  readonly inten: number;
  readonly t: number;
  readonly s: number;
  readonly cx: number;
  readonly by: number;
}

function seg(lines: Float32Array, n: number, cap: number, x1: number, y1: number, x2: number, y2: number, a: number, kind: number): number {
  if (n >= cap) return n;
  const o = n * LINE_STRIDE;
  lines[o] = x1;
  lines[o + 1] = y1;
  lines[o + 2] = x2;
  lines[o + 3] = y2;
  lines[o + 4] = a;
  lines[o + 5] = kind;
  return n + 1;
}

/** Air line shapes: lightning bolts on a strike and the sonar ring. Returns the new segment count. */
export function airLines(look: IdleLook, b: Box, c: IdleCtx, lines: Float32Array, start: number, g: LineCtx, boltCap: number): number {
  const { cap, inten, t, s, cx } = g;
  let n = start;
  if (!c.reduced && c.strike >= 0 && boltCap > 0) {
    const a = 0.5 * Math.min(1, inten) * (1 - c.strike / 6);
    const nB = Math.min(boltCap, hash01(c.strike, s + 110) < 0.5 ? 1 : 2);
    for (let k = 0; k < nB; k++) {
      const left = hash01(k, s + 111) < 0.5;
      let x = b.x + (left ? 0.03 : 0.97) * b.w;
      let y = b.y + (0.2 + 0.2 * hash01(k, s + 112)) * b.h;
      for (let j = 0; j < 6; j++) {
        const nx = b.x + (left ? 0.03 : 0.97) * b.w + (hash01(j, s + 113 + k * 31) - 0.5) * 0.16 * b.w;
        const ny = y + 0.09 * b.h;
        n = seg(lines, n, cap, x, y, nx, ny, a, LineKind.arc);
        x = nx;
        y = ny;
      }
      // One short branch off the middle of the bolt.
      n = seg(lines, n, cap, x, y, x + (left ? 0.1 : -0.1) * b.w, y + 0.05 * b.h, a * 0.7, LineKind.arc);
      n = seg(lines, n, cap, x + (left ? 0.1 : -0.1) * b.w, y + 0.05 * b.h, x + (left ? 0.15 : -0.15) * b.w, y + 0.12 * b.h, a * 0.5, LineKind.arc);
    }
  }
  if (look.signature === 'sonarPing' && !c.reduced) {
    const l = (t % 120) / 120;
    const r = l * 0.9 * b.w;
    for (let d = 0; d < 8; d++) {
      const e = (d + 1) % 8;
      n = seg(lines, n, cap, cx + (DIRS[d * 2] ?? 0) * r, b.y + 0.5 * b.h + (DIRS[d * 2 + 1] ?? 0) * r, cx + (DIRS[e * 2] ?? 0) * r, b.y + 0.5 * b.h + (DIRS[e * 2 + 1] ?? 0) * r, 0.3 * (1 - l) * inten, LineKind.sonar);
    }
  }
  return n;
}

/** Earth line shapes: the ground crack. Returns the new segment count. */
export function earthLines(c: IdleCtx, b: Box, lines: Float32Array, start: number, g: LineCtx): number {
  const { cap, inten, t, s, cx, by } = g;
  let n = start;
  if (!c.noGround) {
    const a = (c.reduced ? 0.3 : 0.18 + 0.2 * tri(t / 120)) * inten;
    let x = cx - 0.35 * b.w;
    let y = by - 3;
    for (let j = 0; j < 6; j++) {
      const nx = x + (0.12 * b.w) * (1 + hash01(j, s + 120) * 0.4);
      const ny = by - 3 + (hash01(j, s + 121) - 0.3) * 4;
      n = seg(lines, n, cap, x, y, nx, ny, a, LineKind.crack);
      // Three of the joints fork into a short branch that dips toward the floor.
      if (j % 2 === 1) {
        const dir = hash01(j, s + 122) < 0.5 ? -1 : 1;
        n = seg(lines, n, cap, nx, ny, nx + dir * 0.06 * b.w, ny + 2 + 3 * hash01(j, s + 123), a * 0.8, LineKind.crack);
      }
      x = nx;
      y = ny;
    }
  }
  return n;
}

/** Dispatches to the element's line generator (none for fire, water and void). */
export function elementLines(el: IdleElement, look: IdleLook, b: Box, c: IdleCtx, lines: Float32Array, start: number, g: LineCtx, boltCap: number): number {
  if (el === 'air') return airLines(look, b, c, lines, start, g, boltCap);
  if (el === 'earth') return earthLines(c, b, lines, start, g);
  return start;
}
