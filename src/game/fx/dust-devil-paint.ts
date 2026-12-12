import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';

/**
 * Dust Devil view (Cyclonius slot 3, air trap; design row in docs/design/signature-traps.md): a grim whirl of grit and wind. No
 * face, no hands: only a dust vortex. View only. Five poses: `cast` (the whirl spins up as `phase.arm` grows), `idle` (a low
 * spinning skirt of dust), `trigger` (the shove: the vortex rises tall and lifts, grit flung outward), `death` (the whirl
 * collapses and fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static pose. `paintTrap` uses it
 * for a Gust owned by DEVIL_OWNER when DUST_DEVIL_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type DevilState = 'cast' | 'idle' | 'trigger' | 'death';

/** Grit bands stacked up the funnel. */
export const DEVIL_BANDS = 5;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const DEVIL_STATIC_T = 1.3;
/** Ground perspective: decals are this much flatter than wide. */
const FLAT = 0.6;

export interface DevilPose {
  /** Whirl size 0..1 of full. */
  readonly size: number;
  /** Funnel height factor: low skirt in idle, tall when the shove fires. */
  readonly height: number;
  /** Spin speed (radians per clock second). */
  readonly spin: number;
  /** Grit flung outward 0..1 (trigger). */
  readonly fling: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function devilPose(state: DevilState, phase: TrapPhase, reduced = false, fade = 1): DevilPose {
  const t = reduced ? DEVIL_STATIC_T : phase.t;
  const f = clamp01(fade);
  switch (state) {
    case 'cast': return { size: 0.3 + 0.7 * phase.arm, height: 0.4, spin: 4 + 2 * phase.arm, fling: 0, alpha: 1 };
    case 'idle': return { size: 1, height: 0.55 + 0.08 * Math.sin(t * 2), spin: 6, fling: 0, alpha: 1 };
    case 'trigger': return { size: 1, height: 1, spin: 10, fling: 1, alpha: 1 };
    case 'death': return { size: 0.4 + 0.6 * f, height: 0.3 * f + 0.1, spin: 3, fling: 0, alpha: f };
  }
}

/** Paints the devil centred at (cx, cy). `base` is the air colour (TRAP_COLORS), `a` the trap alpha. */
export function paintDustDevil(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: DevilState = 'idle', reduced = false, fade = 1,
): void {
  const pose = devilPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const t = reduced ? DEVIL_STATIC_T : p.t;
  const dust = tone(0xb09c78, 0.45, 0.7);
  const wind = tone(base, 0.5, 0.9);
  const s = pose.size;
  const lift = state === 'trigger' ? 5 : 0;
  under.fillStyle(0x0a0906, 0.4 * k).fillEllipse(cx, cy + 6, 30 * (0.5 + 0.5 * s), 12);
  // Funnel: wider ellipse bands stacked upward, each swung round by the spin.
  const h = 30 * pose.height * s;
  for (let i = 0; i < DEVIL_BANDS; i++) {
    const u = i / (DEVIL_BANDS - 1);
    const w = (10 + 22 * u) * s;
    const y = cy - lift - u * h;
    const x = cx + Math.sin(t * pose.spin * 0.3 + i * 1.7) * 4 * s * (0.4 + u);
    under.fillStyle(dust, (0.5 - 0.25 * u) * k).fillEllipse(x, y, w, w * FLAT * 0.5);
    under.lineStyle(1, wind, 0.3 * k).strokeEllipse(x, y, w * 1.2, w * FLAT * 0.6);
  }
  // Orbiting grit.
  for (let i = 0; i < 8; i++) {
    const ang = t * pose.spin * 0.25 + (i / 8) * TAU + hash01(i, 81);
    const r = (10 + 10 * hash01(i, 82) + 12 * pose.fling) * s;
    const gy = cy - lift - hash01(i, 83) * h;
    glow.fillStyle(dust, 0.55 * k).fillCircle(cx + Math.cos(ang) * r, gy + Math.sin(ang) * r * FLAT * 0.5, 1.2);
  }
  // Faint wind sheen at the core.
  glow.fillStyle(tone(base, 0.8, 1.1), 0.1 * k).fillEllipse(cx, cy - h * 0.5, 22 * s, 22 * s * FLAT);
}

/**
 * Which pose a devil shows. `phase.arm` below 1 is the cast; `shove` is a shove firing (trigger); over the last ticks of its life
 * (`phase.urgency` 0 to 1) it collapses in the death pose.
 */
export function devilStateOf(phase: TrapPhase, shove = false): { state: DevilState; fade: number } {
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  if (shove) return { state: 'trigger', fade: 1 };
  return { state: 'idle', fade: 1 };
}

/** The devil as a `TrapPainter`-shaped function (what the Gust path calls for a DEVIL_OWNER trap when the flag is on). */
export function paintDustDevilTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, shove = false): void {
  const { state, fade } = devilStateOf(p, shove);
  // Reduced motion arrives as the frozen clock (t = DEVIL_STATIC_T) with no urgency.
  paintDustDevil(under, glow, cx, cy, p, a, base, state, p.t === DEVIL_STATIC_T, fade);
}
