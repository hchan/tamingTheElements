import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Stone Husk view (Rokcore slot 3, earth minion; design row in docs/design/signature-traps.md, sim name Stone Shell): a hunched
 * rock-crab that walks in front of Rokcore and blocks shots. View only, standalone (called from `paintTrap` in `trap-paint.ts`). Four poses:
 * `cast` (grit gathers into a shell, `phase.arm` 0 to 1), `idle` (the settled shell, slow breathing sway), `trigger` (a shot
 * hits it: the shell flinches and dust jumps) and `death` (the shell cracks apart and fades; `fade` 1 to 0). Reduced motion
 * freezes the clock, so every state is one static pose.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type HuskState = 'cast' | 'idle' | 'trigger' | 'death';

/** Shell plates. */
export const HUSK_PLATES = 5;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const HUSK_STATIC_T = 1.3;
const FLAT = 0.6;
/** Shell half-width (px) at full size. */
const HALF_W = 22;

export interface HuskPose {
  /** Shell size 0..1 of full. */
  readonly size: number;
  /** Vertical sway (px, positive is down). */
  readonly sway: number;
  /** Impact flash 0..1 (only while `trigger`). */
  readonly flinch: number;
  /** Crack spread 0..1 (death). */
  readonly crack: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function huskPose(state: HuskState, phase: TrapPhase, reduced = false, fade = 1): HuskPose {
  const t = reduced ? HUSK_STATIC_T : phase.t;
  const sway = Math.sin(t * 2.5) * 1.2;
  switch (state) {
    case 'cast': return { size: 0.3 + 0.7 * phase.arm, sway: 0, flinch: 0, crack: 0, alpha: 0.5 + 0.5 * phase.arm };
    case 'idle': return { size: 1, sway, flinch: 0, crack: 0, alpha: 1 };
    case 'trigger': return { size: 1, sway: 2, flinch: 1, crack: 0, alpha: 1 };
    case 'death': return { size: 1, sway: 0, flinch: 0, crack: 1 - clamp01(fade), alpha: clamp01(fade) };
  }
}

const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** Paints the husk centred at (cx, cy). `base` is the earth colour (TRAP_COLORS), `a` the trap alpha. */
export function paintStoneHusk(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: HuskState = 'idle', reduced = false, fade = 1,
): void {
  const pose = huskPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const rock = tone(base, 0.4, 0.6);
  const lit = tone(base, 0.5, 0.85);
  const crevice = 0x0b0907;
  const w = HALF_W * pose.size;
  const y = cy + pose.sway;
  // Shadow, then legs, then the dome of the shell as stacked grey-brown plates.
  under.fillStyle(crevice, 0.4 * k).fillEllipse(cx, cy + 5, w * 2.3, w * 2.3 * FLAT * 0.5);
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1;
    const lx = cx + side * w * (0.55 + 0.35 * (i % 2));
    under.lineStyle(2.2, crevice, 0.7 * k).lineBetween(lx, y + 2, lx + side * 5 * pose.size, y + 7 + hash01(i, 41) * 2);
  }
  under.fillStyle(rock, 0.85 * k).fillEllipse(cx, y - 2, w * 2, w * 2 * FLAT);
  for (let i = 0; i < HUSK_PLATES; i++) {
    const f = i / (HUSK_PLATES - 1) - 0.5;
    const px = cx + f * w * 1.5;
    const py = y - 4 - (1 - Math.abs(f) * 2) * 5 * pose.size + (hash01(i, 43) - 0.5) * 2;
    const ps = (5 + hash01(i, 47) * 3) * pose.size;
    under.fillStyle(i % 2 === 0 ? lit : rock, 0.7 * k).fillEllipse(px, py, ps * 2, ps * 1.3);
    under.lineStyle(1.2, crevice, 0.55 * k).strokeEllipse(px, py, ps * 2, ps * 1.3);
  }
  // Two dull eyes under the brow; earth has no light of its own, so the glow stays faint.
  glow.fillStyle(tone(0xd8b878, 0.4, 0.8), 0.25 * k).fillCircle(cx - w * 0.35, y + 1, 1.6).fillCircle(cx + w * 0.35, y + 1, 1.6);
  if (pose.flinch > 0) {
    glow.fillStyle(lit, 0.35 * k).fillEllipse(cx, y - 3, w * 2.4, w * 2.4 * FLAT);
    for (let i = 0; i < 4; i++) glow.fillStyle(lit, 0.5 * k).fillCircle(cx + (hash01(i, 51) - 0.5) * w * 2, y - 8 - hash01(i, 53) * 8, 1.4);
  }
  if (pose.crack > 0) {
    // The shell splits: dark seams spreading from the crown, and chunks falling away.
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * w * 0.5 * pose.crack;
      under.lineStyle(1.8, crevice, 0.8 * k + 0.2 * pose.crack).lineBetween(cx, y - 8, cx + dx, y + 2);
      under.fillStyle(rock, 0.7 * k).fillRect(cx + dx * 1.6 - 1.5, y + 3 + pose.crack * 4, 3, 3);
    }
  }
}

/** Which pose a husk shows: `phase.arm` below 1 is the cast, then idle; `hit` forces the trigger flinch; `dying` (0 to 1, `phase.urgency` when omitted) is the death. */
export function huskStateOf(phase: TrapPhase, hit = false, dying = phase.urgency): { state: HuskState; fade: number } {
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (dying > 0) return { state: 'death', fade: 1 - dying };
  if (hit) return { state: 'trigger', fade: 1 };
  return { state: 'idle', fade: 1 };
}

/** The husk as a `TrapPainter`-shaped function (reduced motion arrives as the frozen clock, with no urgency). */
export function paintStoneHuskTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, hit = false): void {
  const { state, fade } = huskStateOf(p, hit);
  paintStoneHusk(under, glow, cx, cy, p, a, base, state, p.t === HUSK_STATIC_T, fade);
}
