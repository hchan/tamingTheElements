import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import { TAU } from './tau';
import type { TrapPhase } from './trap-fx';

/**
 * Resonance Chime view (Echo slot 3, air trap; design row in docs/design/signature-traps.md): a hanging bone chime with a faint air
 * shimmer. View only. Five poses: `cast` (the chime is hung and the bones grow in as `phase.arm` grows), `idle` (swaying gently, a
 * shimmer ring that pulses quicker as the end nears), `ring1` (stage 2, after the first ring: a faint ripple closes in on the second
 * ring's radius as `ripple` goes 0 to 1), `ring2` (the second ring fires: wider, stronger sound rings) and `death` (the chime
 * falls silent, the bones sag and the whole fades; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static
 * pose. `paintTrap` uses it for a Gust owned by CHIME_OWNER when RESONANCE_CHIME_ENABLED is on.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type ChimeState = 'cast' | 'idle' | 'ring1' | 'ring2' | 'death';

/** Bones hanging from the crossbar. */
export const CHIME_BONES = 5;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const CHIME_STATIC_T = 1.3;
/** Ticks of the gap between the two rings (CHIME_RING_GAP_TICKS in the sim data; a view constant so `src/game` need not import it). */
export const CHIME_GAP_TICKS = 50;
/** Ground perspective: decals are this much flatter than wide. */
const FLAT = 0.6;
const BAR_W = 26;
const BONE_LEN = 16;

export interface ChimePose {
  /** Chime size 0..1 of full. */
  readonly size: number;
  /** Sway amplitude (radians) of the hanging bones. */
  readonly sway: number;
  /** Faint idle shimmer strength 0..1. */
  readonly shimmer: number;
  /** Closing ripple 0..1 (only while `ring1`). */
  readonly ripple: number;
  /** Sound-ring strength 0..1 (ring1 faint, ring2 full). */
  readonly ring: number;
  /** Sound-ring radius factor: 1 is the first ring, 1.5 the second (CHIME_RING2_PM). */
  readonly reach: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/**
 * The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`; `ringIn`
 * (ticks to the second ring, as `RenderArcade.trapRing`) only matters in `ring1`.
 */
export function chimePose(state: ChimeState, phase: TrapPhase, reduced = false, fade = 1, ringIn = CHIME_GAP_TICKS): ChimePose {
  const t = reduced ? CHIME_STATIC_T : phase.t;
  const speed = 2 + (reduced ? 0 : phase.urgency * 8);
  const pulse = 0.65 + 0.35 * Math.sin(t * speed);
  const f = clamp01(fade);
  switch (state) {
    case 'cast': return { size: 0.3 + 0.7 * phase.arm, sway: 0.05, shimmer: 0.1 * phase.arm, ripple: 0, ring: 0, reach: 1, alpha: 1 };
    case 'idle': return { size: 1, sway: 0.12 + 0.06 * Math.sin(t * 1.7), shimmer: 0.25 + 0.35 * pulse, ripple: 0, ring: 0, reach: 1, alpha: 1 };
    case 'ring1': return { size: 1, sway: 0.25 + 0.05 * Math.sin(t * 6), shimmer: 0.4, ripple: clamp01(1 - ringIn / CHIME_GAP_TICKS), ring: 0.35, reach: 1, alpha: 1 };
    case 'ring2': return { size: 1, sway: 0.4, shimmer: 0.8, ripple: 1, ring: 1, reach: 1.5, alpha: 1 };
    case 'death': return { size: 0.6 + 0.4 * f, sway: 0.02, shimmer: 0.05 * f, ripple: 0, ring: 0, reach: 1, alpha: f };
  }
}

/** Paints the chime centred at (cx, cy). `base` is the air colour (TRAP_COLORS), `a` the trap alpha. */
export function paintResonanceChime(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: ChimeState = 'idle', reduced = false, fade = 1, ringIn = CHIME_GAP_TICKS,
): void {
  const pose = chimePose(state, p, reduced, fade, ringIn);
  const k = a * pose.alpha;
  const t = reduced ? CHIME_STATIC_T : p.t;
  const bone = tone(0xd8d0bc, 0.4, 0.75);
  const air = tone(base, 0.6, 0.9);
  const s = pose.size;
  // Shadow on the ground.
  under.fillStyle(0x070a0c, 0.45 * k).fillEllipse(cx, cy + 6, 34 * (0.6 + 0.4 * s), 14);
  // Crossbar, then bones hanging and swaying from it.
  const barY = cy - 14 * s;
  under.fillStyle(tone(base, 0.3, 0.35), 0.95 * k).fillRect(cx - (BAR_W / 2) * s, barY - 1.5, BAR_W * s, 3);
  for (let i = 0; i < CHIME_BONES; i++) {
    const bx = cx + ((i / (CHIME_BONES - 1)) - 0.5) * (BAR_W - 4) * s;
    const len = BONE_LEN * s * (0.7 + 0.3 * hash01(i, 71));
    const swing = Math.sin(t * 3 + i * 1.3) * pose.sway;
    const tx = bx + Math.sin(swing) * len;
    const ty = barY + Math.cos(swing) * len;
    const w = 1.6 + hash01(i, 72);
    under.fillStyle(bone, 0.9 * k).fillTriangle(bx - w, barY, bx + w, barY, tx, ty);
    under.fillStyle(air, 0.35 * k).fillCircle(tx, ty, 1.4);
  }
  // Faint air shimmer round the chime.
  if (pose.shimmer > 0) {
    glow.fillStyle(tone(base, 0.8, 1.1), 0.1 * pose.shimmer * k).fillEllipse(cx, cy - 4, 40, 40 * FLAT);
    const gx = cx + Math.sin(t * 1.2) * 12;
    glow.fillStyle(tone(base, 0.85, 1.1), 0.2 * pose.shimmer * k).fillCircle(gx, barY - 4 + Math.sin(t * 2) * 2, 2);
  }
  // Sound rings: ring1 a faint ripple closing on the second radius, ring2 two expanding rings.
  if (pose.ring > 0) {
    const r1 = 22 * pose.reach;
    const ringCol = tone(0xe4f2ee, 0.5, 1.05);
    glow.lineStyle(1.5 + pose.ring, ringCol, 0.35 * pose.ring * k).strokeEllipse(cx, cy, r1 * 2, r1 * 2 * FLAT);
    if (state === 'ring1') {
      const rr = 22 * 1.5 * (1.3 - 0.3 * pose.ripple);
      glow.lineStyle(1, ringCol, 0.25 * pose.ripple * k).strokeEllipse(cx, cy, rr * 2, rr * 2 * FLAT);
    } else {
      glow.lineStyle(1.5, ringCol, 0.4 * k).strokeEllipse(cx, cy, r1 * 1.4, r1 * 1.4 * FLAT);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TAU + hash01(i, 73);
        glow.fillStyle(ringCol, 0.5 * k).fillCircle(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * FLAT, 1.4);
      }
    }
  }
}

/**
 * Which pose a chime shows. `phase.arm` below 1 is the cast; `burst` is the second ring firing; `ringIn` >= 0 (stage 2, ticks to the
 * second ring) is the ripple pose; over the last ticks of its life (`phase.urgency` 0 to 1) it falls silent in the death pose.
 */
export function chimeStateOf(phase: TrapPhase, burst = false, ringIn = -1): { state: ChimeState; fade: number } {
  if (burst) return { state: 'ring2', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  if (ringIn >= 0) return { state: 'ring1', fade: 1 };
  return { state: 'idle', fade: 1 };
}

/** The chime as a `TrapPainter`-shaped function (what the Gust path calls for a CHIME_OWNER trap when the flag is on). */
export function paintResonanceChimeTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, burst = false, ringIn = -1): void {
  const { state, fade } = chimeStateOf(p, burst, ringIn);
  // Reduced motion arrives as the frozen clock (t = CHIME_STATIC_T) with no urgency.
  paintResonanceChime(under, glow, cx, cy, p, a, base, state, p.t === CHIME_STATIC_T, fade, ringIn);
}
