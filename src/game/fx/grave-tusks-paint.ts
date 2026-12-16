import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Grave Tusks view (Pax slot 3, earth trap; design row in docs/design/signature-traps.md): bone tusks buried in the soil. View only,
 * standalone, called from `paintTrap` in `trap-paint.ts`. Four poses: `cast` (the soil heaves, cracks and a mound grow with `phase.arm`),
 * `idle` (the tips of the tusks just show, a slow dust shiver, quicker as the end nears), `trigger` (the tusks burst up) and
 * `death` (they crumble to rubble and fade; `fade` 1 to 0). Reduced motion freezes the clock, so every state is one static pose.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type TusksState = 'cast' | 'idle' | 'trigger' | 'death';

/** Tusks in the ring. */
export const TUSK_COUNT = 5;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const TUSKS_STATIC_T = 1.3;
const FLAT = 0.6;
/** Ring radius (px) at full size. */
const RING = 22;
/** Tusk height (px) when fully burst up. */
const TUSK_H = 30;

export interface TusksPose {
  /** Soil heave (mound and cracks) 0..1. */
  readonly heave: number;
  /** Tusk height 0..1 of full (tips show at idle, full at trigger). */
  readonly rise: number;
  /** Dust shiver 0..1 (pulses at idle). */
  readonly dust: number;
  /** Rubble amount 0..1 (death). */
  readonly rubble: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function tusksPose(state: TusksState, phase: TrapPhase, reduced = false, fade = 1): TusksPose {
  const t = reduced ? TUSKS_STATIC_T : phase.t;
  const speed = 3 + (reduced ? 0 : phase.urgency * 8);
  const pulse = 0.65 + 0.35 * Math.sin(t * speed);
  switch (state) {
    case 'cast': return { heave: 0.15 + 0.85 * phase.arm, rise: 0, dust: 0.2 * phase.arm, rubble: 0, alpha: 1 };
    case 'idle': return { heave: 1, rise: 0.22, dust: 0.3 + 0.4 * pulse, rubble: 0, alpha: 1 };
    case 'trigger': return { heave: 1, rise: 1, dust: 1, rubble: 0, alpha: 1 };
    case 'death': return { heave: 1, rise: 0.4 * clamp01(fade), dust: 0, rubble: 1, alpha: clamp01(fade) };
  }
}

const tone = (c: number, keep: number, dark: number): number => mute(c, keep, dark);

/** Paints the tusks centred at (cx, cy). `base` is the earth colour (TRAP_COLORS), `a` the trap alpha. */
export function paintGraveTusks(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: TusksState = 'idle', reduced = false, fade = 1,
): void {
  const pose = tusksPose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const soil = tone(base, 0.4, 0.55);
  const bone = tone(0xd8cfb4, 0.45, 0.85);
  const shade = tone(0x8a7f66, 0.4, 0.7);
  const dark = 0x0c0907;
  const t = reduced ? TUSKS_STATIC_T : p.t;
  // Heaved soil: a dark stain and a mound that grows with the heave.
  under.fillStyle(dark, 0.35 * k).fillEllipse(cx, cy + 2, RING * 2.4, RING * 2.4 * FLAT);
  under.fillStyle(soil, 0.5 * k).fillEllipse(cx, cy, RING * 1.9 * pose.heave, RING * 1.9 * pose.heave * FLAT);
  // Cracks radiate from the middle; more of them as the soil heaves.
  const cracks = Math.max(1, Math.round(TUSK_COUNT * pose.heave));
  for (let i = 0; i < cracks; i++) {
    const ang = (i / TUSK_COUNT) * Math.PI * 2 + hash01(i, 41);
    const len = RING * (0.6 + 0.5 * hash01(i, 43)) * pose.heave;
    under.lineStyle(1.6, dark, 0.7 * k).lineBetween(cx, cy, cx + Math.round(Math.cos(ang) * len), cy + Math.round(Math.sin(ang) * len * FLAT));
  }
  // The tusks: bone fangs leaning inward, a lit half over a shaded half, base on the ring.
  if (pose.rise > 0) {
    for (let i = 0; i < TUSK_COUNT; i++) {
      const ang = (i / TUSK_COUNT) * Math.PI * 2 + 0.3;
      const bx = cx + Math.cos(ang) * RING * 0.8;
      const by = cy + Math.sin(ang) * RING * 0.8 * FLAT;
      const h = TUSK_H * pose.rise * (0.8 + 0.4 * hash01(i, 47));
      const w = 3.5 + 2 * pose.rise;
      const lean = (cx - bx) * 0.25;
      under.fillStyle(shade, 0.85 * k).fillTriangle(bx - w, by, bx + w, by, bx + lean, by - h);
      under.fillStyle(bone, 0.8 * k).fillTriangle(bx - w, by, bx, by, bx + lean, by - h);
    }
  }
  // Dust drifting up off the soil.
  if (pose.dust > 0) {
    for (let i = 0; i < 4; i++) {
      const rise = (t * 6 + hash01(i, 53) * 20) % 20;
      glow.fillStyle(tone(base, 0.5, 0.95), 0.18 * pose.dust * k * (1 - rise / 20))
        .fillCircle(cx + (hash01(i, 59) - 0.5) * RING * 1.6, cy - rise * FLAT, 2.2);
    }
  }
  // Rubble: crumbled bone chips on the soil.
  if (pose.rubble > 0) {
    for (let i = 0; i < 9; i++) {
      const x = cx + (hash01(i, 61) - 0.5) * RING * 2;
      const y = cy + (hash01(i, 67) - 0.5) * RING * 2 * FLAT;
      under.fillStyle(i % 2 ? bone : shade, 0.7 * k).fillRect(x, y, 2 + hash01(i, 71) * 2, 1.5);
    }
  }
}

/**
 * Which pose the tusks show. `phase.arm` below 1 is the cast; once armed they idle; over the last ticks of life
 * (`phase.urgency` 0 to 1) the death pose crumbles them out. `burst` forces the trigger pose (the moment the tusks fire).
 */
export function tusksStateOf(phase: TrapPhase, burst = false): { state: TusksState; fade: number } {
  if (burst) return { state: 'trigger', fade: 1 };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

/** The tusks as a `TrapPainter`-shaped function (what a Spike path would call for a Pax trap once hooked up). */
export function paintGraveTusksTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number): void {
  const { state, fade } = tusksStateOf(p);
  // Reduced motion arrives as the frozen clock (t = TUSKS_STATIC_T) with no urgency.
  paintGraveTusks(under, glow, cx, cy, p, a, base, state, p.t === TUSKS_STATIC_T, fade);
}
