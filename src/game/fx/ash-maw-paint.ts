import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Ash Maw view (Sindarosa slot 3, fire trap; design row in docs/design/signature-traps.md): a maw of grey ash buried in the floor,
 * its jaws smouldering. View only. Four poses: `cast` (the mound heaves up and the jaws part as `phase.arm` grows), `idle` (jaws
 * ajar, an ember glow in the throat and wisps rising, quicker as the end nears), `trigger` (the bite: jaws snapped shut with a
 * flash) and `death` (the maw crumbles to ash and fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one
 * static pose. `paintTrap` uses it for a Spike owned by MAW_OWNER when ASH_MAW_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type MawState = 'cast' | 'idle' | 'trigger' | 'death';

/** Teeth per jaw. */
export const MAW_TEETH = 5;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const MAW_STATIC_T = 1.3;
const FLAT = 0.6;
/** Jaw half-width (px) at full size. */
const HALF_W = 24;
/** Tooth height (px) at full size. */
const TOOTH = 14;

export interface MawPose {
  /** Mound size 0..1 of full. */
  readonly mound: number;
  /** Jaw gap 0..1 (1 wide open, 0 shut). */
  readonly gap: number;
  /** Throat ember glow 0..1. */
  readonly glow: number;
  /** Rising wisps strength 0..1 (the arm tell). */
  readonly wisps: number;
  /** Bite flash 0..1 (only while `trigger`). */
  readonly flash: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function mawPose(state: MawState, phase: TrapPhase, reduced = false, fade = 1): MawPose {
  const t = reduced ? MAW_STATIC_T : phase.t;
  const speed = 3 + (reduced ? 0 : phase.urgency * 8);
  const pulse = 0.65 + 0.35 * Math.sin(t * speed);
  switch (state) {
    case 'cast': return { mound: 0.3 + 0.7 * phase.arm, gap: 0.5 * phase.arm, glow: 0.1 * phase.arm, wisps: 0.2 * phase.arm, flash: 0, alpha: 1 };
    case 'idle': return { mound: 1, gap: 0.5 + 0.1 * Math.sin(t * 2), glow: 0.3 + 0.4 * pulse, wisps: 0.6 + 0.4 * pulse, flash: 0, alpha: 1 };
    case 'trigger': return { mound: 1, gap: 0, glow: 1, wisps: 0.3, flash: 1, alpha: 1 };
    case 'death': return { mound: 0.6 + 0.4 * clamp01(fade), gap: 0.1, glow: 0.15 * clamp01(fade), wisps: 0.2 * clamp01(fade), flash: 0, alpha: clamp01(fade) };
  }
}

const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** Paints the maw centred at (cx, cy). `base` is the fire colour (TRAP_COLORS), `a` the trap alpha. */
export function paintAshMaw(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: MawState = 'idle', reduced = false, fade = 1,
): void {
  const pose = mawPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const ash = 0x2b2926;
  const bone = tone(0x9a9288, 0.4, 0.8);
  const hot = tone(base, 0.8, 1.05);
  const t = reduced ? MAW_STATIC_T : p.t;
  const w = HALF_W * (0.5 + 0.5 * pose.mound);
  // Ash mound with a dark throat slit.
  under.fillStyle(ash, 0.55 * k).fillEllipse(cx, cy + 2, w * 2.2, 14 * pose.mound + 4);
  const gapPx = 10 * pose.gap * FLAT;
  under.fillStyle(0x070605, 0.8 * k).fillEllipse(cx, cy, w * 1.8, gapPx + 3);
  glow.fillStyle(hot, (0.1 + 0.5 * pose.glow) * k).fillEllipse(cx, cy, w * 1.2, gapPx + 2);
  // Two rows of teeth, the upper pointing down and the lower pointing up, meeting when the gap closes.
  for (let i = 0; i < MAW_TEETH; i++) {
    const f = i / (MAW_TEETH - 1) - 0.5;
    const x = cx + f * 2 * w * 0.85;
    const h = TOOTH * pose.mound * (0.8 + 0.4 * hash01(i, 41));
    const half = 3 + hash01(i, 43) * 1.5;
    under.fillStyle(bone, 0.85 * k).fillTriangle(x - half, cy - gapPx / 2, x + half, cy - gapPx / 2, x, cy - gapPx / 2 + h * FLAT + 1);
    under.fillStyle(bone, 0.85 * k).fillTriangle(x - half, cy + gapPx / 2, x + half, cy + gapPx / 2, x, cy + gapPx / 2 - h * FLAT - 1);
  }
  // Rising ash wisps (the arm tell).
  if (pose.wisps > 0) {
    for (let i = 0; i < 3; i++) {
      const age = reduced ? 0.4 + i * 0.2 : (t * 0.6 + i / 3) % 1;
      const x = cx + (hash01(i, 47) - 0.5) * w * 1.2 + Math.sin(t * 2 + i) * 2;
      const y = cy - 4 - age * 26;
      glow.fillStyle(tone(0xc8b8a0, 0.3, 0.9), 0.35 * pose.wisps * (1 - age) * k).fillCircle(x, y, 2 + age * 2);
    }
  }
  if (pose.flash > 0) glow.fillStyle(tone(0xffc060, 0.6, 1.1), 0.5 * pose.flash * k).fillEllipse(cx, cy, w * 2, 12);
}

/**
 * Which pose a maw shows. `phase.arm` below 1 is the cast; once armed the maw idles; over the last ticks of its life
 * (`phase.urgency` 0 to 1) it crumbles in the death pose. `bite` forces the trigger pose (the moment the jaws snap shut).
 */
export function mawStateOf(phase: TrapPhase, bite = false): { state: MawState; fade: number } {
  if (bite) return { state: 'trigger', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

/** The maw as a `TrapPainter`-shaped function (what the Spike path calls for a MAW_OWNER trap when the flag is on). */
export function paintAshMawTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, bite = false): void {
  const { state, fade } = mawStateOf(p, bite);
  // Reduced motion arrives as the frozen clock (t = MAW_STATIC_T) with no urgency.
  paintAshMaw(under, glow, cx, cy, p, a, base, state, p.t === MAW_STATIC_T, fade);
}
