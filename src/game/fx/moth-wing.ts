import type Phaser from 'phaser';
import { TAU } from './tau';

type Gfx = Phaser.GameObjects.Graphics;
type Pt = { x: number; y: number };

/**
 * Ember Moth wing fills, raw (NOT through `mute`: mute darkens and greys, which turned the wings into dark brown under a cream rim).
 * Painted outermost first; each smaller stack sits nearer the body, so the wing goes orange at the edge to dark ember at the body.
 */
export const MOTH_WING_OUTER = 0xf08a24;
export const MOTH_WING_MID = 0xc4521a;
export const MOTH_WING_INNER = 0x7a2a0e;
export const MOTH_VEIN_COLOR = 0x3a1306;
/** Effective wing fill opacity at full alpha (every wing fill is drawn at least this opaque). */
export const MOTH_FILL_ALPHA = 0.92;
export const MOTH_RIM_COLOR = 0xffc070;
export const MOTH_RIM_ALPHA = 0.7;

function ellipsePts(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 14; i++) pts.push({ x: cx + Math.cos((i / 14) * TAU) * rx, y: cy + Math.sin((i / 14) * TAU) * ry });
  return pts;
}

/** One Ember Moth wing as two rounded lobes: a larger upper lobe (raised by the flap `lift`) and a smaller lower lobe. */
export function mothWingLobes(cx: number, my: number, k: number, lift: number, side: number): { upper: Pt[]; lower: Pt[] } {
  return {
    upper: ellipsePts(cx + side * 13 * k, my - 10 * k * lift, 14 * k, 17 * k * lift),
    lower: ellipsePts(cx + side * 9 * k, my + 10 * k, 8 * k, 9 * k),
  };
}

function fill(g: Gfx, pts: Pt[], color: number, alpha: number): void {
  g.fillStyle(color, alpha).fillPoints(pts as Phaser.Math.Vector2[], true);
}

/** Paints one wing: opaque orange-to-ember lobes (under, normal blend), dark veins, then a 0.7 rim (glow, additive). */
export function paintMothWing(under: Gfx, glow: Gfx, cx: number, my: number, k: number, lift: number, side: number, a: number): void {
  const { upper, lower } = mothWingLobes(cx, my, k, lift, side);
  const al = MOTH_FILL_ALPHA * a;
  fill(under, lower, MOTH_WING_OUTER, al);
  fill(under, upper, MOTH_WING_OUTER, al);
  const mid = mothWingLobes(cx, my, k * 0.78, lift, side);
  fill(under, mid.lower, MOTH_WING_MID, al);
  fill(under, mid.upper, MOTH_WING_MID, al);
  fill(under, mothWingLobes(cx, my, k * 0.5, lift, side).upper, MOTH_WING_INNER, al);
  const root = { x: cx + side * 2 * k, y: my };
  const lcx = cx + side * 13 * k;
  const lcy = my - 10 * k * lift;
  for (const [fx, fy] of [[0.85, -0.55], [0.95, 0.05], [0.6, 0.7]] as const) {
    const tip = { x: lcx + side * fx * 14 * k, y: lcy + fy * 17 * k * lift };
    const bend = { x: (root.x + tip.x) / 2, y: (root.y + tip.y) / 2 - 2 * k };
    under.lineStyle(1.3, MOTH_VEIN_COLOR, 0.75 * a).strokePoints([root, bend, tip] as Phaser.Math.Vector2[], false);
  }
  glow.lineStyle(3, MOTH_RIM_COLOR, MOTH_RIM_ALPHA * a).strokePoints(upper as Phaser.Math.Vector2[], true);
  glow.lineStyle(2.4, MOTH_RIM_COLOR, MOTH_RIM_ALPHA * a).strokePoints(lower as Phaser.Math.Vector2[], true);
}
