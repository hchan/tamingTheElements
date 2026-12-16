import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Gnarlroot view (Treenoc slot 3, earth minion; design row in docs/design/signature-traps.md): a rooted thorn sapling that bursts from the
 * ground, whips foes and roots a lingerer. View only, unhooked (nothing calls it yet). Four poses: `cast` (roots grip the ground and the
 * sapling rises with `phase.arm`), `idle` (a slow sway, quicker as the end nears), `trigger` (the whip lash and root tendrils across the
 * ground) and `death` (it withers and fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static pose.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type GnarlState = 'cast' | 'idle' | 'trigger' | 'death';

/** Trunk joints. */
export const GNARL_JOINTS = 6;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const GNARL_STATIC_T = 1.3;
const FLAT = 0.6;
/** Full trunk height (px). */
const HEIGHT = 34;
/** Root spread half-width (px). */
const SPREAD = 24;
const ROOTS = 5;

export interface GnarlPose {
  /** Trunk height 0..1 of full. */
  readonly rise: number;
  /** Trunk sway 0..1. */
  readonly sway: number;
  /** Whip lash and ground tendrils 0..1 (only while `trigger`). */
  readonly lash: number;
  /** Wither 0..1 (death: leaves and bark die back). */
  readonly wither: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function gnarlPose(state: GnarlState, phase: TrapPhase, reduced = false, fade = 1): GnarlPose {
  const t = reduced ? GNARL_STATIC_T : phase.t;
  const speed = 2 + (reduced ? 0 : phase.urgency * 6);
  const sway = 0.5 + 0.5 * Math.sin(t * speed);
  switch (state) {
    case 'cast': return { rise: 0.15 + 0.85 * phase.arm, sway: 0, lash: 0, wither: 0, alpha: 1 };
    case 'idle': return { rise: 1, sway, lash: 0, wither: 0, alpha: 1 };
    case 'trigger': return { rise: 1, sway: 1, lash: 1, wither: 0, alpha: 1 };
    case 'death': return { rise: 1, sway: 0, lash: 0, wither: 1 - clamp01(fade), alpha: clamp01(fade) };
  }
}

/** Paints the sapling rooted at (cx, cy). `base` is the earth colour (TRAP_COLORS), `a` the trap alpha. */
export function paintGnarlroot(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: GnarlState = 'idle', reduced = false, fade = 1,
): void {
  const pose = gnarlPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const bark = mute(base, 0.35, 0.55);
  const dead = mute(0x6a5a40, 0.3, 0.7);
  const thorn = mute(base, 0.5, 0.95);
  const moss = mute(0x6f8a3a, 0.4, 0.75);
  const wood = pose.wither > 0 ? dead : bark;
  const t = reduced ? GNARL_STATIC_T : p.t;
  // Churned soil under the roots.
  under.fillStyle(0x0c0907, 0.4 * k).fillEllipse(cx, cy + 2, SPREAD * 2, SPREAD * 2 * FLAT * 0.5);
  // Roots gripping the ground: gnarled, forking lines that spread wider when the whip lashes.
  const reach = SPREAD * (0.55 + 0.45 * pose.rise) * (1 + 0.35 * pose.lash);
  for (let r = 0; r < ROOTS; r++) {
    const dir = r % 2 === 0 ? 1 : -1;
    const len = reach * (0.5 + 0.5 * hash01(r, 41));
    const ex = cx + dir * len * (0.6 + 0.4 * ((r >> 1) / 2));
    const ey = cy + (hash01(r, 43) - 0.3) * 8 * FLAT + 2;
    const mx = cx + dir * len * 0.45;
    const my = cy + 4 + hash01(r, 47) * 3;
    under.lineStyle(3 - r * 0.35, wood, 0.8 * k).strokePoints(
      [{ x: cx, y: cy }, { x: mx, y: my }, { x: ex, y: ey }] as Phaser.Math.Vector2[], false);
  }
  // The trunk: a crooked line that bends with the sway.
  const h = HEIGHT * pose.rise;
  const lean = (pose.sway - 0.5) * 8 * (1 - pose.wither * 0.5) + pose.wither * 6;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < GNARL_JOINTS; i++) {
    const f = i / (GNARL_JOINTS - 1);
    pts.push({ x: cx + lean * f * f + (hash01(i, 53) - 0.5) * 4 * f, y: cy - h * f });
  }
  under.lineStyle(5 - pose.wither * 2, wood, 0.9 * k).strokePoints(pts as Phaser.Math.Vector2[], false);
  // Thorns along the trunk, alternating sides.
  for (let i = 1; i < GNARL_JOINTS - 1; i++) {
    const s = i % 2 === 0 ? 1 : -1;
    const j = pts[i] ?? { x: cx, y: cy };
    under.fillStyle(thorn, 0.85 * k).fillTriangle(j.x, j.y - 1.5, j.x, j.y + 1.5, j.x + s * (7 - pose.wither * 3), j.y - 3);
  }
  // A crown of leaf-scraps that browns as it withers.
  const top = pts[GNARL_JOINTS - 1] ?? { x: cx, y: cy };
  if (pose.rise > 0.5) {
    for (let i = 0; i < 3; i++) {
      const lx = top.x + (i - 1) * 6;
      const ly = top.y - 2 - hash01(i, 59) * 4 + pose.wither * 5;
      under.fillStyle(pose.wither > 0.5 ? dead : moss, 0.7 * k).fillEllipse(lx, ly, 7, 4);
    }
  }
  if (pose.lash > 0) {
    // The whip: a sweeping thorned tendril snapping out from the crown, plus a dust ring on the ground.
    const sweep = Math.sin(t * 14) * 4;
    const tip = { x: top.x + SPREAD * 1.4, y: top.y + 8 + sweep };
    const mid = { x: top.x + SPREAD * 0.6, y: top.y - 6 };
    glow.lineStyle(2.4, thorn, 0.75 * k).strokePoints([top, mid, tip] as Phaser.Math.Vector2[], false);
    glow.fillStyle(moss, 0.55 * k).fillTriangle(tip.x, tip.y - 3, tip.x, tip.y + 3, tip.x + 7, tip.y);
    glow.lineStyle(1.4, mute(base, 0.4, 1), 0.35 * k).strokeEllipse(cx, cy + 2, reach * 2, reach * 2 * FLAT * 0.5);
  }
}

/**
 * Which pose a sapling shows. `phase.arm` below 1 is the cast; once armed it idles and, over the last ticks of its life
 * (`phase.urgency` 0 to 1), the death pose fades it out. `lash` forces the trigger pose (the moment of a hit).
 */
export function gnarlStateOf(phase: TrapPhase, lash = false): { state: GnarlState; fade: number } {
  if (lash) return { state: 'trigger', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

/** The sapling as a `TrapPainter`-shaped function (used by `trap-paint.ts`). Reduced motion arrives as the frozen clock. */
export function paintGnarlrootTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, lash = false): void {
  const { state, fade } = gnarlStateOf(p, lash);
  paintGnarlroot(under, glow, cx, cy, p, a, base, state, p.t === GNARL_STATIC_T, fade);
}
