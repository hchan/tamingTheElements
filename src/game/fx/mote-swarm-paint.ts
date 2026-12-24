import type Phaser from 'phaser';
import { TRAP_BOX_PX, TRAP_TRIGGER_PX } from '@core/index';
import { mute } from './grim-fx';
import { hash01 } from './int-hash';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';

/**
 * Mote Swarm (Wispera's minion, `TrapKind.minion`; view only). The sim moves the swarm's spot after the foe; the orbit here is
 * drawn, not simulated: every mote is a pure function of `phase.t` (tick / 50) and the spot, so reduced motion (frozen `t`) is a
 * still pose. No rune ring and no ground decal: a loose cloud of small ragged dark-rimmed darts, unlike every planted trap.
 * The trap layer is behind the fighters, so the cloud is split by orbit depth: the trap painter draws the far motes, and
 * trap-life-pips draws the near ones in front, where they cross the body the swarm is on.
 * `paintSwarmTag` is the life and team read over the cloud (used by trap-life-pips): one pip per fifth of the life left, round
 * for the own side, pointed and bracketed for the foe, so neither relies on colour.
 */
type Gfx = Phaser.GameObjects.Graphics;

export const SWARM_MOTES = 18;
/** Cloud half width and half height (px), from the sim's touch reach: once armed no mote shows where the swarm cannot drain. */
export const SWARM_RX = TRAP_BOX_PX / 2 + TRAP_TRIGGER_PX;
export const SWARM_RY = SWARM_RX - 8;
/** Seconds of the phase clock a mote looks back to find which way it is heading. */
const TAIL_S = 0.09;
const OUTLINE = 0x0a0604;

export interface Mote {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** On the near side of its orbit: drawn in front of the fighters. */
  readonly front: boolean;
}

/**
 * Mote `i` at clock `t`, relative to the swarm's centre. `spread` above 1 throws the cloud wider (it gathers while arming).
 * Neighbours turn in opposite directions at their own speed and breathe in and out, so the cloud never reads as a ring.
 */
export function moteAt(i: number, t: number, spread: number): Mote {
  const way = i % 2 === 0 ? 1 : -1;
  const ang = hash01(i, 61) * TAU + way * t * (1.4 + hash01(i, 62) * 2);
  const breathe = 1 + Math.sin(t * (1.1 + hash01(i, 63)) + i) * 0.16;
  const reach = (0.35 + hash01(i, 64) * 0.5) * breathe * spread;
  return {
    x: Math.cos(ang) * SWARM_RX * reach,
    y: Math.sin(ang * (i % 3 === 0 ? 2 : 1) + hash01(i, 65)) * SWARM_RY * reach,
    r: 3.4 + hash01(i, 66) * 2.4,
    front: Math.sin(ang) > 0,
  };
}

/** How many motes are still up: all of them, thinning over the last window of life (`urgency`, 0 with reduced motion). */
export function moteCount(urgency: number): number {
  return Math.round(SWARM_MOTES * (1 - 0.6 * urgency));
}

/** One half of a dart, as a path: `fillTriangle` is left to the foe's tag, which tells the sides apart by shape. */
function wedge(g: Gfx, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
  g.beginPath().moveTo(ax, ay).lineTo(bx, by).lineTo(cx, cy).closePath().fillPath();
}

/** A dart at (x, y) heading (ux, uy): a short nose, two shoulders and a longer crooked tail, in two halves. */
function dart(g: Gfx, x: number, y: number, ux: number, uy: number, nose: number, side: number, tail: number, wag: number, front: number, back: number, alpha: number): void {
  const lx = x - uy * side;
  const ly = y + ux * side;
  const rx = x + uy * side;
  const ry = y - ux * side;
  g.fillStyle(back, alpha);
  wedge(g, lx, ly, rx, ry, x - ux * tail - uy * wag, y - uy * tail + ux * wag);
  g.fillStyle(front, alpha);
  wedge(g, x + ux * nose, y + uy * nose, lx, ly, rx, ry);
}

/** The far motes (`front` false, the trap painter's call) or the near ones. */
export function paintMoteSwarm(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, front = false): void {
  const body = mute(base, 0.85, 0.9);
  const shade = mute(base, 0.8, 0.55);
  const spread = 1.7 - 0.7 * p.arm;
  const k = Math.min(1, (0.8 + 0.2 * p.arm) * a * (p.arm < 1 ? 1.5 : 1)); // the arming dim of `a` is too faint for dots
  const n = moteCount(p.urgency);
  for (let i = 0; i < n; i++) {
    const m = moteAt(i, p.t, spread);
    if (m.front !== front) continue;
    const from = moteAt(i, p.t - TAIL_S, spread);
    const x = cx + m.x;
    const y = cy + m.y;
    const len = Math.sqrt((m.x - from.x) ** 2 + (m.y - from.y) ** 2);
    const ux = len > 0.001 ? (m.x - from.x) / len : 1;
    const uy = len > 0.001 ? (m.y - from.y) / len : 0;
    const wag = (hash01(i, 67) - 0.5) * 2.4 * m.r;
    under.fillStyle(OUTLINE, 0.16 * k).fillCircle(x, y, m.r * 2.4); // a smoky smudge: the cloud holds its shape on pale floors
    under.lineStyle(1.5, OUTLINE, 0.8 * k);
    for (const s of [-1, 1]) under.lineBetween(x, y, x - ux * m.r - uy * s * m.r * 2, y - uy * m.r + ux * s * m.r * 2); // barbs
    dart(under, x, y, ux, uy, m.r * 1.6 + 2.5, m.r + 1.6, m.r * 3 + 3, wag, OUTLINE, OUTLINE, 0.9 * k);
    dart(under, x, y, ux, uy, m.r * 1.6, m.r * 0.8, m.r * 3, wag, body, shade, 0.95 * k);
    glow.fillStyle(0xe8dcff, 0.9 * k).fillCircle(x + ux * m.r * 0.6, y + uy * m.r * 0.6, Math.min(1.8, m.r * 0.34)); // one cold pinprick eye
  }
}

export const TAG_PIPS = 5;
const PIP_R = 7;
const PIP_GAP = 18;

/** Pips still lit for `frac` (0..1) of the life left: at least one while the swarm lives. */
export function tagLit(frac: number): number {
  return Math.min(TAG_PIPS, Math.max(1, Math.ceil(frac * TAG_PIPS)));
}

function diamond(g: Gfx, x: number, y: number, r: number): void {
  g.fillTriangle(x - r, y, x + r, y, x, y - r * 1.3).fillTriangle(x - r, y, x + r, y, x, y + r * 1.3);
}

/**
 * The tag centred on (x, y): TAG_PIPS pips, spent ones left as dim holes. Own side: round pips on a flat rail. Foe: diamonds
 * between two inward-pointing barbs. `alpha` carries the arming dim and the last-moments blink.
 */
export function paintSwarmTag(g: Gfx, x: number, y: number, foe: boolean, frac: number, color: number, alpha: number): void {
  const lit = tagLit(frac);
  const half = ((TAG_PIPS - 1) * PIP_GAP) / 2;
  for (let i = 0; i < TAG_PIPS; i++) {
    const px = x - half + i * PIP_GAP;
    const on = i < lit;
    const r = on ? PIP_R : PIP_R * 0.55;
    g.fillStyle(OUTLINE, 0.9 * alpha);
    if (foe) diamond(g, px, y, r + 2);
    else g.fillCircle(px, y, r + 2);
    g.fillStyle(on ? color : 0x6a6458, (on ? 1 : 0.7) * alpha);
    if (foe) diamond(g, px, y, r);
    else g.fillCircle(px, y, r);
  }
  const edge = half + PIP_R + 5;
  if (!foe) {
    g.fillStyle(OUTLINE, 0.9 * alpha).fillRect(x - edge, y + PIP_R + 3, edge * 2, 4);
    g.fillStyle(color, alpha).fillRect(x - edge + 1, y + PIP_R + 4, edge * 2 - 2, 2);
    return;
  }
  for (const side of [-1, 1]) {
    const tip = x + side * edge;
    g.fillStyle(OUTLINE, 0.9 * alpha).fillTriangle(tip, y, tip + side * 12, y - 10, tip + side * 12, y + 10);
    g.fillStyle(color, alpha).fillTriangle(tip + side * 3, y, tip + side * 10, y - 6, tip + side * 10, y + 6);
  }
}
