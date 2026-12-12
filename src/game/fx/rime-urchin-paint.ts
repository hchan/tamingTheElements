import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';

/**
 * Rime Urchin view (Morblass slot 3, water trap; design row in docs/design/signature-traps.md): a frosted, spined urchin half-buried
 * in the floor. View only. Four poses: `cast` (the shell rises and the spines creep out as `phase.arm` grows), `idle` (spines out,
 * a cold glint travelling over the rime, quicker as the end nears), `trigger` (the burst: ice spines at full length with a pale
 * flash) and `death` (fire melts it: the spines sink, a meltwater pool spreads and the whole fades; `fade` 1 to 0). Reduced motion
 * freezes the clock, so every state is one static pose. `paintTrap` uses it for a Spike owned by URCHIN_OWNER when
 * RIME_URCHIN_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type UrchinState = 'cast' | 'idle' | 'trigger' | 'death';

/** Spines round the shell. */
export const URCHIN_SPINES = 11;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const URCHIN_STATIC_T = 1.3;
/** Ground perspective: decals are this much flatter than wide. */
const FLAT = 0.6;
/** Shell radius (px) at full size and spine length (px) at full extension. */
const SHELL_R = 12;
const SPINE_LEN = 20;

export interface UrchinPose {
  /** Shell size 0..1 of full. */
  readonly mound: number;
  /** Spine extension 0..1 (1 full length). */
  readonly spines: number;
  /** Frost glint strength 0..1. */
  readonly frost: number;
  /** Burst flash 0..1 (only while `trigger`). */
  readonly flash: number;
  /** Meltwater spread 0..1 (only while `death`). */
  readonly melt: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function urchinPose(state: UrchinState, phase: TrapPhase, reduced = false, fade = 1): UrchinPose {
  const t = reduced ? URCHIN_STATIC_T : phase.t;
  const speed = 2.5 + (reduced ? 0 : phase.urgency * 8);
  const pulse = 0.65 + 0.35 * Math.sin(t * speed);
  const f = clamp01(fade);
  switch (state) {
    case 'cast': return { mound: 0.3 + 0.7 * phase.arm, spines: 0.1 + 0.6 * phase.arm, frost: 0.1 * phase.arm, flash: 0, melt: 0, alpha: 1 };
    case 'idle': return { mound: 1, spines: 0.85 + 0.05 * Math.sin(t * 2), frost: 0.3 + 0.4 * pulse, flash: 0, melt: 0, alpha: 1 };
    case 'trigger': return { mound: 1, spines: 1, frost: 1, flash: 1, melt: 0, alpha: 1 };
    case 'death': return { mound: 0.5 + 0.5 * f, spines: 0.85 * f, frost: 0.1 * f, flash: 0, melt: 1 - f, alpha: f };
  }
}

/** Paints the urchin centred at (cx, cy). `base` is the water colour (TRAP_COLORS), `a` the trap alpha. */
export function paintRimeUrchin(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: UrchinState = 'idle', reduced = false, fade = 1,
): void {
  const pose = urchinPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const t = reduced ? URCHIN_STATIC_T : p.t;
  const rime = tone(0xcfe8f2, 0.4, 0.8);
  const ice = tone(base, 0.6, 0.9);
  const r = SHELL_R * pose.mound;
  // Frozen patch (and meltwater spreading while it dies).
  under.fillStyle(0x070a0c, 0.5 * k).fillEllipse(cx, cy + 2, 46 * (0.6 + 0.4 * pose.mound), 22);
  if (pose.melt > 0) under.fillStyle(tone(base, 0.5, 0.45), 0.6 * (1 - 0.5 * pose.melt) * a).fillEllipse(cx, cy + 3, 30 + 26 * pose.melt, (14 + 10 * pose.melt) * FLAT * 1.6);
  // Spines, back to front so the near ones overlap the far ones; the lower half is buried so they only fan upward.
  const order = Array.from({ length: URCHIN_SPINES }, (_, i) => i).sort((m, n) => Math.sin(m * 1.1) - Math.sin(n * 1.1));
  for (const i of order) {
    const ang = Math.PI * (1.08 + 0.84 * (i / (URCHIN_SPINES - 1))) + (hash01(i, 61) - 0.5) * 0.1;
    const len = SPINE_LEN * pose.spines * (0.65 + 0.35 * hash01(i, 62));
    const bx = cx + Math.cos(ang) * r * 0.9;
    const by = cy + Math.sin(ang) * r * FLAT;
    const tx = cx + Math.cos(ang) * (r * 0.9 + len);
    const ty = cy + Math.sin(ang) * (r * 0.9 + len) * 0.9;
    const w = 1.8 + hash01(i, 63);
    under.fillStyle(ice, 0.9 * k).fillTriangle(bx - w, by, bx + w, by, tx, ty);
    under.fillStyle(rime, 0.55 * k).fillTriangle(bx, by, bx + w, by, tx, ty);
  }
  // The shell: a dark dome with a frosted crown.
  under.fillStyle(tone(base, 0.35, 0.3), 0.95 * k).fillEllipse(cx, cy, r * 2, r * 1.5);
  under.fillStyle(rime, 0.4 * k).fillEllipse(cx, cy - r * 0.25, r * 1.4, r * 0.7);
  // A cold glint travelling over the rime.
  if (pose.frost > 0) {
    const gx = cx + Math.sin(t * 1.4) * r * 0.6;
    glow.fillStyle(tone(base, 0.8, 1.1), 0.25 * pose.frost * k).fillCircle(gx, cy - r * 0.3, 3 + 3 * pose.frost);
    glow.fillStyle(tone(base, 0.7, 1.05), 0.1 * pose.frost * k).fillEllipse(cx, cy, 44, 24);
  }
  if (pose.flash > 0) glow.fillStyle(tone(0xdff4ff, 0.5, 1.1), 0.5 * pose.flash * k).fillEllipse(cx, cy - 4, 56, 30);
  if (pose.flash > 0) for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + hash01(i, 65);
    glow.fillStyle(rime, 0.5 * k).fillCircle(cx + Math.cos(ang) * 24, cy - 6 + Math.sin(ang) * 14, 1.4);
  }
}

/**
 * Which pose an urchin shows. `phase.arm` below 1 is the cast; once armed it idles; over the last ticks of its life
 * (`phase.urgency` 0 to 1) it melts in the death pose. `burst` forces the trigger pose (the moment the spines fire).
 */
export function urchinStateOf(phase: TrapPhase, burst = false): { state: UrchinState; fade: number } {
  if (burst) return { state: 'trigger', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

/** The urchin as a `TrapPainter`-shaped function (what the Spike path calls for a URCHIN_OWNER trap when the flag is on). */
export function paintRimeUrchinTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, burst = false): void {
  const { state, fade } = urchinStateOf(p, burst);
  // Reduced motion arrives as the frozen clock (t = URCHIN_STATIC_T) with no urgency.
  paintRimeUrchin(under, glow, cx, cy, p, a, base, state, p.t === URCHIN_STATIC_T, fade);
}
