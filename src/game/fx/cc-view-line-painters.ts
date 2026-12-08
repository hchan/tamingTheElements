import type Phaser from 'phaser';
import { CC_GYRE_COLOR, CC_LINE_STRIDE, CC_LOOKS, CcLineKind, MAX_CC_SEGS_TOTAL, type CcOut } from './cc-fx';
import { hash01, mute } from './grim-fx';
import type { Box } from '../views/hero-scale';

/** Line and ring painters for the crowd-control overlay (split from cc-view-painters.ts, pure move). */
export interface CcLineState {
  readonly out: CcOut;
  readonly box: Box;
  usedSegs: number;
  nRing: number;
  reducedNow: boolean;
  contrastNow: boolean;
}

export const RING_TICKS = 14;
const CRACK_RAYS = 6;
const MUCK_UNDER = 0x1c1a14;
const STRAND_COLOR = mute(0x8a8060);
const SCUFF_COLOR = mute(0xb0a48a);
const RING_COLOR = mute(0xc8d4d0);
/** Crack rays: unit directions (no trig) and a length factor. */
const RAY_X = [0.9, 0.5, -0.4, -0.9, -0.5, 0.35];
const RAY_Y = [-0.3, -0.85, -0.9, 0.2, 0.85, 0.9];
const RAY_LEN = [0.9, 0.7, 0.8, 0.85, 0.65, 0.75];

function lineStroke(g: Phaser.GameObjects.Graphics, w: number, color: number, a: number, x1: number, y1: number, x2: number, y2: number): void {
  g.lineStyle(w, color, a).lineBetween(x1, y1, x2, y2);
}

export function drawLines(s: CcLineState, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, n: number): void {
  const lines = s.out.lines;
  for (let i = 0; i < n; i++) {
    if (s.usedSegs >= MAX_CC_SEGS_TOTAL) return;
    const o = i * CC_LINE_STRIDE;
    const a = lines[o + 4] ?? 0;
    if (a <= 0.01) continue;
    const kind = lines[o + 5] ?? 0;
    const x1 = lines[o] ?? 0;
    const y1 = lines[o + 1] ?? 0;
    const x2 = lines[o + 2] ?? 0;
    const y2 = lines[o + 3] ?? 0;
    s.usedSegs++;
    if (kind === CcLineKind.gyre) {
      if (s.contrastNow) lineStroke(g, 5, 0x000000, 0.5 * a, x1, y1, x2, y2);
      else lineStroke(add, 11, CC_GYRE_COLOR, a * 0.28, x1, y1, x2, y2);
      lineStroke(g, 3, CC_GYRE_COLOR, Math.min(0.95, a * 1.2), x1, y1, x2, y2);
    } else if (kind === CcLineKind.strand) {
      lineStroke(g, 6, MUCK_UNDER, a * 0.6, x1, y1, x2, y2);
      lineStroke(g, 3, STRAND_COLOR, a, x1, y1, x2, y2);
    } else {
      if (s.contrastNow) lineStroke(g, 4, 0x000000, 0.45 * a, x1, y1, x2, y2);
      lineStroke(g, 2.5, SCUFF_COLOR, a, x1, y1, x2, y2);
    }
  }
}

/** Fractured lines over the body when a Classic freeze lets go: six jagged rays that fade. Not a flash: a fade only. */
export function drawCrack(s: CcLineState, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, u: number, salt: number): void {
  const box = s.box;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.5;
  const a = 0.85 * (1 - u);
  const grow = s.reducedNow ? 1 : 0.55 + 0.45 * Math.min(1, u * 2.5);
  for (let r = 0; r < CRACK_RAYS && s.usedSegs + 2 <= MAX_CC_SEGS_TOTAL; r++) {
    const dx = RAY_X[r] ?? 0;
    const dy = RAY_Y[r] ?? 0;
    const len = box.h * 0.5 * (RAY_LEN[r] ?? 0.7) * grow;
    const mx = cx + dx * len * 0.5 + (hash01(r, salt) - 0.5) * box.w * 0.1;
    const my = cy + dy * len * 0.5;
    const ex = cx + dx * len;
    const ey = cy + dy * len;
    lineStroke(g, 4, 0x0c1014, a * 0.7, cx, cy, mx, my);
    lineStroke(g, 4, 0x0c1014, a * 0.7, mx, my, ex, ey);
    lineStroke(g, 1.6, CC_LOOKS.locked.color, a, cx, cy, mx, my);
    lineStroke(g, 1.6, CC_LOOKS.locked.color, a, mx, my, ex, ey);
    if (!s.contrastNow) lineStroke(add, 7, CC_LOOKS.locked.color, a * 0.25, cx, cy, ex, ey);
    s.usedSegs += 2;
  }
}

export function drawRing(s: CcLineState, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, age: number): void {
  const box = s.box;
  const u = Math.min(1, age / RING_TICKS);
  const grow = s.reducedNow ? 0.6 : 0.35 + 0.65 * u;
  const fade = s.reducedNow ? 1 - Math.min(1, age / 6) : 1 - u;
  if (fade <= 0.02) return;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.55;
  const w = box.w * 1.5 * grow;
  const h = box.h * 0.7 * grow;
  if (s.contrastNow) {
    g.lineStyle(5, 0x000000, 0.5 * fade).strokeEllipse(cx, cy, w, h, 24);
  } else {
    add.lineStyle(9, RING_COLOR, 0.3 * fade).strokeEllipse(cx, cy, w, h, 24);
  }
  g.lineStyle(2.5, RING_COLOR, 0.85 * fade).strokeEllipse(cx, cy, w, h, 24);
  s.nRing++;
}
