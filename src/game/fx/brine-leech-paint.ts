import type Phaser from 'phaser';
import { mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Brine Leech view (Curomo slot 3, water minion; design row in docs/design/signature-traps.md): a pale eel-leech that slides along
 * the floor toward the foe and latches onto the legs. View only. Four poses: `cast` (it wells up out of the brine, growing with
 * `phase.arm`), `idle` (a slither along a travelling sine spine), `latch` (it bunches tight round the legs and its drip pulses) and
 * `death` (it flattens and fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static pose. `paintTrap` uses it for the Puddle kind when
 * BRINE_LEECH_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type LeechState = 'cast' | 'idle' | 'latch' | 'death';

/** Spine joints, head last. */
export const LEECH_JOINTS = 9;
/** The frozen clock of the static pose (seconds-like, the same value `trapPhase` uses for reduced motion). */
export const LEECH_STATIC_T = 1.3;
const FLAT = 0.6;
/** Body length (px) at full size. */
const LEN = 34;

export interface LeechPose {
  /** Spine offsets from the leech's centre (px), tail first, head last; the head leads toward +x. */
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  /** Body width scale 0..1 (thin while welling up, fat while latched). */
  readonly girth: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
  /** Drip glow strength 0..1 (only while latched). */
  readonly drip: number;
}

/**
 * The pose for one frame. `phase.arm` sizes the cast, `phase.t` drives the slither (ignored when `reduced`), `fade` (1 alive, 0 gone)
 * only matters in `death`. Pure: the painter and its tests share it.
 */
export function leechPose(state: LeechState, phase: TrapPhase, reduced = false, fade = 1): LeechPose {
  const t = reduced ? LEECH_STATIC_T : phase.t;
  const grow = state === 'cast' ? phase.arm : 1;
  const len = LEN * (0.25 + 0.75 * grow);
  const amp = state === 'latch' ? 1.5 : state === 'death' ? 0.5 : 4.5 * (0.4 + 0.6 * grow);
  const speed = state === 'latch' ? 9 : 5 + (reduced ? 0 : phase.urgency * 5);
  // A latched leech bunches up: the spine is squeezed to 55% and thickens.
  const squeeze = state === 'latch' ? 0.55 : state === 'death' ? 1.1 : 1;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < LEECH_JOINTS; i++) {
    const f = i / (LEECH_JOINTS - 1);
    xs.push((f - 0.5) * len * squeeze);
    // Waves grow toward the tail, as an eel's do, and travel tail to head.
    ys.push(Math.sin(t * speed - f * 5.2) * amp * (1.2 - f) * FLAT);
  }
  const girth = state === 'latch' ? 1 : state === 'death' ? 0.6 : 0.5 + 0.35 * grow;
  const alpha = state === 'death' ? Math.max(0, Math.min(1, fade)) : 1;
  const drip = state === 'latch' ? 0.6 + 0.4 * Math.sin(t * 8) : 0;
  return { xs, ys, girth, alpha, drip };
}

const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** Paints the leech centred at (cx, cy), facing +x. `base` is the water colour (TRAP_COLORS), `a` the trap alpha. */
export function paintBrineLeech(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: LeechState = 'idle', reduced = false, fade = 1,
): void {
  const pose = leechPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const pale = tone(0xd6e2e0, 0.3, 0.85);
  const belly = tone(base, 0.35, 0.45);
  under.fillStyle(0x000000, 0.35 * k).fillEllipse(cx, cy + 4, LEN * 1.3 * (0.4 + 0.6 * pose.girth), 7);
  // Body: overlapping discs from tail to head, thinning at both ends (a pale back over a dull blue belly).
  for (let i = 0; i < LEECH_JOINTS; i++) {
    const f = i / (LEECH_JOINTS - 1);
    const r = (2.2 + 3.4 * Math.sin(Math.PI * (0.12 + 0.76 * f))) * pose.girth * (i === LEECH_JOINTS - 1 ? 0.9 : 1.15);
    const x = cx + (pose.xs[i] ?? 0);
    const y = cy + (pose.ys[i] ?? 0);
    under.fillStyle(belly, 0.9 * k).fillEllipse(x, y + 1, r * 2.2, r * 1.5);
    under.fillStyle(pale, 0.9 * k).fillEllipse(x, y - 0.5, r * 2, r * 1.3);
  }
  // Head: a dark sucker mouth with a pale ring.
  const hx = cx + (pose.xs[LEECH_JOINTS - 1] ?? 0) + 2;
  const hy = cy + (pose.ys[LEECH_JOINTS - 1] ?? 0);
  under.fillStyle(0x0c0907, 0.85 * k).fillEllipse(hx, hy, 4.6, 3.4);
  under.lineStyle(1, pale, 0.7 * k).strokeEllipse(hx, hy, 5.6, 4.2);
  if (pose.drip > 0) glow.fillStyle(tone(base, 0.8, 1.1), 0.5 * pose.drip * k).fillCircle(hx, hy + 5 + pose.drip * 3, 1.4);
  glow.fillStyle(tone(base, 0.6, 1), 0.1 * k).fillEllipse(cx, cy, LEN * 0.9, 9);
}

/**
 * The leech as a `TrapPainter` (what the Puddle painter path calls when the leech flag is on): arming is the cast pose, the last
 * ticks of life (`phase.urgency` 0 to 1) are the death pose fading out, a latched leech (`RenderArcade.trapLatched`) shows the latch
 * pose, otherwise it slithers.
 */
export function leechStateOf(phase: TrapPhase, latched = false): { state: LeechState; fade: number } {
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (latched) return { state: 'latch', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

export function paintBrineLeechTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, latched = false): void {
  const { state, fade } = leechStateOf(p, latched);
  // Reduced motion arrives as the frozen clock (t = LEECH_STATIC_T) with no urgency; the pose helper then matches the static pose.
  paintBrineLeech(under, glow, cx, cy, p, a, base, state, p.t === LEECH_STATIC_T, fade);
}
