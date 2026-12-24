import type Phaser from 'phaser';
import { mute } from './grim-fx';
import { hash01 } from './int-hash';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';

/**
 * Mote Swarm (Wispera's minion, `TrapKind.minion`; view only). The sim moves the swarm's spot after the foe; the orbit here is
 * drawn, not simulated: every mote is a pure function of `phase.t` (tick / 50) and the spot, so reduced motion (frozen `t`) is a
 * still pose. No rune ring and no ground decal: a loose cloud of small dark-rimmed motes, unlike every planted trap.
 * The trap layer is behind the fighters, so the cloud is split by orbit depth: the trap painter draws the far motes, and
 * trap-life-pips draws the near ones in front, where they cross the body the swarm is on.
 * `paintSwarmTag` is the life and team read over the cloud (used by trap-life-pips): one pip per fifth of the life left, round
 * for the own side, pointed and bracketed for the foe, so neither relies on colour.
 */
type Gfx = Phaser.GameObjects.Graphics;

export const SWARM_MOTES = 18;
/** Cloud half width and half height (px): wider than a fighter, so motes show round the body they trail. */
export const SWARM_RX = 80;
export const SWARM_RY = 66;
/** Seconds of the phase clock each mote's tail reaches back. */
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
  const reach = (0.35 + hash01(i, 64) * 0.65) * breathe * spread;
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

/** The far motes (`front` false, the trap painter's call) or the near ones. */
export function paintMoteSwarm(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, front = false): void {
  const body = mute(base, 0.85, 1.05);
  const spread = 1.7 - 0.7 * p.arm;
  const k = Math.min(1, (0.8 + 0.2 * p.arm) * a * (p.arm < 1 ? 1.5 : 1)); // the arming dim of `a` is too faint for dots
  const n = moteCount(p.urgency);
  for (let i = 0; i < n; i++) {
    const m = moteAt(i, p.t, spread);
    if (m.front !== front) continue;
    const back = moteAt(i, p.t - TAIL_S, spread);
    const x = cx + m.x;
    const y = cy + m.y;
    under.lineStyle(m.r * 1.6, OUTLINE, 0.35 * k).lineBetween(cx + back.x, cy + back.y, x, y);
    glow.lineStyle(m.r, body, 0.4 * k).lineBetween(cx + back.x, cy + back.y, x, y);
    under.fillStyle(OUTLINE, 0.85 * k).fillCircle(x, y, m.r + 1.4);
    under.fillStyle(body, 0.95 * k).fillCircle(x, y, m.r);
    glow.fillStyle(body, 0.14 * k).fillCircle(x, y, m.r * 2.6);
    glow.fillStyle(0xd8ccf0, 0.75 * k).fillCircle(x, y, m.r * 0.45);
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
