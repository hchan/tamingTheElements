import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Magma Vent view (Lavax slot 3, fire trap; design row in docs/design/signature-traps.md): a dark crack in the floor that glows as it
 * arms, erupts a lava column and leaves a lava pool. View only. Five poses: `cast` (a hairline crack lengthens with `phase.arm`),
 * `idle` (the full crack glows and pulses, quicker as the end nears), `trigger` (the lava column), `pool` (a lingering, flickering
 * pool) and `death` (the pool cools and fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static pose.
 * `paintTrap` uses it for a Fire Bomb owned by LAVA_OWNER when LAVA_CRACK_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type VentState = 'cast' | 'idle' | 'trigger' | 'pool' | 'death';

/** Crack joints. */
export const VENT_JOINTS = 8;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const VENT_STATIC_T = 1.3;
const FLAT = 0.6;
/** Crack half-length (px) at full size. */
const HALF_LEN = 26;

export interface VentPose {
  /** Crack length 0..1 of full. */
  readonly crack: number;
  /** Crack glow 0..1. */
  readonly glow: number;
  /** Lava column height 0..1 (only while `trigger`). */
  readonly column: number;
  /** Pool size 0..1 (pool, death; the trigger starts it). */
  readonly pool: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function ventPose(state: VentState, phase: TrapPhase, reduced = false, fade = 1): VentPose {
  const t = reduced ? VENT_STATIC_T : phase.t;
  const speed = 4 + (reduced ? 0 : phase.urgency * 8);
  const pulse = 0.65 + 0.35 * Math.sin(t * speed);
  switch (state) {
    case 'cast': return { crack: 0.2 + 0.8 * phase.arm, glow: 0.1 * phase.arm, column: 0, pool: 0, alpha: 1 };
    case 'idle': return { crack: 1, glow: 0.35 + 0.4 * pulse, column: 0, pool: 0, alpha: 1 };
    case 'trigger': return { crack: 1, glow: 1, column: 1, pool: 0.5, alpha: 1 };
    case 'pool': return { crack: 1, glow: 0.3 + 0.3 * pulse, column: 0, pool: 1, alpha: 1 };
    case 'death': return { crack: 1, glow: 0.2 * Math.max(0, Math.min(1, fade)), column: 0, pool: 1, alpha: Math.max(0, Math.min(1, fade)) };
  }
}

const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** Paints the vent centred at (cx, cy). `base` is the fire colour (TRAP_COLORS), `a` the trap alpha. */
export function paintMagmaVent(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: VentState = 'idle', reduced = false, fade = 1,
): void {
  const pose = ventPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const hot = tone(base, 0.8, 1.05);
  const ember = tone(0xffc060, 0.6, 1.1);
  const char = 0x0c0907;
  const t = reduced ? VENT_STATIC_T : p.t;
  if (pose.pool > 0) {
    // Cooling crust round a hot centre: dark rim, dull orange core.
    under.fillStyle(char, 0.5 * k).fillEllipse(cx, cy + 1, HALF_LEN * 2.1 * pose.pool, HALF_LEN * 2.1 * pose.pool * FLAT);
    under.fillStyle(tone(base, 0.45, 0.5), 0.55 * k).fillEllipse(cx, cy, HALF_LEN * 1.6 * pose.pool, HALF_LEN * 1.6 * pose.pool * FLAT);
  } else {
    under.fillStyle(char, 0.35 * k).fillEllipse(cx, cy + 2, HALF_LEN * 2, 9);
  }
  // The crack: a jagged line through the centre, a dark scar with a glowing seam.
  const n = Math.max(2, Math.round(VENT_JOINTS * pose.crack));
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1) - 0.5;
    pts.push({ x: cx + f * 2 * HALF_LEN * pose.crack, y: cy + (hash01(i, 29) - 0.5) * 8 * FLAT });
  }
  under.lineStyle(2.4, char, 0.8 * k).strokePoints(pts as Phaser.Math.Vector2[], false);
  glow.lineStyle(1.2, hot, (0.15 + 0.75 * pose.glow) * k).strokePoints(pts as Phaser.Math.Vector2[], false);
  glow.fillStyle(hot, 0.12 * pose.glow * k).fillEllipse(cx, cy, HALF_LEN * 1.6, 12);
  if (pose.column > 0) {
    // The eruption: a tapering lava column with an ember tip.
    const h = 34 * pose.column;
    const w = 8 + Math.sin(t * 9) * 1.5;
    glow.fillStyle(hot, 0.4 * k).fillTriangle(cx - w, cy, cx + w, cy, cx, cy - h);
    glow.fillStyle(ember, 0.7 * k).fillTriangle(cx - w * 0.4, cy, cx + w * 0.4, cy, cx, cy - h * 0.8);
  }
}

/**
 * Which pose a vent shows. `phase.arm` below 1 is the cast; once armed the crack idles; `pool` (the sim's armAt -1 lava pool, passed
 * as the view's second-stage flag) is the pool and, over the last ticks of its life (`phase.urgency` 0 to 1), the death pose fading out.
 * `erupt` forces the trigger column (the moment the crack opens).
 */
export function ventStateOf(phase: TrapPhase, pool = false, erupt = false): { state: VentState; fade: number } {
  if (erupt) return { state: 'trigger', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (!pool) return { state: 'idle', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'pool', fade: 1 };
}

/** The vent as a `TrapPainter`-shaped function (what the Fire Bomb path calls for a LAVA_OWNER trap when the flag is on). */
export function paintMagmaVentTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, pool = false, erupt = false): void {
  const { state, fade } = ventStateOf(p, pool, erupt);
  // Reduced motion arrives as the frozen clock (t = VENT_STATIC_T) with no urgency.
  paintMagmaVent(under, glow, cx, cy, p, a, base, state, p.t === VENT_STATIC_T, fade);
}
