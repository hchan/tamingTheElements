import type Phaser from 'phaser';
import { hash01, mute } from './grim-fx';
import type { TrapPhase } from './trap-fx';

/**
 * Bloat Slime view (Ishimi slot 3, water trap; design row in docs/design/signature-traps.md): a sallow slime sac that swells while
 * it arms, wobbles when armed and bursts on touch into three globs that leave a sticky smear. View only, not hooked into `paintTrap`
 * yet. Four poses: `cast` (a small sac swelling with `phase.arm`), `idle` (the full sac wobbling, quicker as the end nears),
 * `trigger` (the burst: three globs thrown out over a spreading smear) and `death` (the smear dries and fades; `fade` 1 to 0).
 * Reduced motion freezes the clock, so every state is one static pose.
 */
type Gfx = Phaser.GameObjects.Graphics;

export type SlimeState = 'cast' | 'idle' | 'trigger' | 'death';

/** Glob count of the burst. */
export const SLIME_GLOBS = 3;
/** The frozen clock of the static pose (the same value `trapPhase` uses for reduced motion). */
export const SLIME_STATIC_T = 1.3;
const FLAT = 0.6;
/** Sac radius (px) at full size. */
const RADIUS = 42;

export interface SlimePose {
  /** Sac size 0..1 of full (0 once burst). */
  readonly sac: number;
  /** Sac wobble 0..1 (squash and stretch). */
  readonly wobble: number;
  /** Glob throw distance 0..1 (only while `trigger`). */
  readonly globs: number;
  /** Sticky smear size 0..1. */
  readonly smear: number;
  /** Overall alpha factor 0..1 (death fades out). */
  readonly alpha: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The pose for one frame. Pure: the painter and its tests share it. `fade` (1 alive, 0 gone) only matters in `death`. */
export function slimePose(state: SlimeState, phase: TrapPhase, reduced = false, fade = 1): SlimePose {
  const t = reduced ? SLIME_STATIC_T : phase.t;
  const speed = 3 + (reduced ? 0 : phase.urgency * 7);
  const wob = 0.5 + 0.5 * Math.sin(t * speed);
  switch (state) {
    case 'cast': return { sac: 0.3 + 0.7 * phase.arm, wobble: 0.1 * phase.arm, globs: 0, smear: 0, alpha: 1 };
    case 'idle': return { sac: 1, wobble: 0.3 + 0.5 * wob, globs: 0, smear: 0, alpha: 1 };
    case 'trigger': return { sac: 0, wobble: 0, globs: 1, smear: 1, alpha: clamp01(fade) };
    case 'death': return { sac: 0, wobble: 0, globs: 0, smear: 1, alpha: clamp01(fade) };
  }
}

/** Paints the slime centred at (cx, cy). `base` is the water colour (TRAP_COLORS), `a` the trap alpha. */
export function paintBloatSlime(
  under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number,
  state: SlimeState = 'idle', reduced = false, fade = 1,
): void {
  const pose = slimePose(state, p, reduced, fade);
  const k = a * pose.alpha;
  const sick = mute(base, 0.45, 0.8);
  const sheen = mute(0xc8d6a0, 0.4, 0.9);
  const murk = 0x0a0d0c;
  // The burst goo is a brighter sallow green than the sac so it reads against a dark floor and round a foe's feet.
  const goo = 0x8aa63a;
  if (pose.smear > 0) {
    // A sticky film: dark rim, dull slime centre, with a few dried flecks.
    const w = RADIUS * 7.5 * pose.smear;
    under.fillStyle(murk, 0.85 * k).fillEllipse(cx, cy + 2, w * 1.12, w * 1.12 * FLAT);
    under.fillStyle(goo, 0.85 * k).fillEllipse(cx, cy, w, w * FLAT);
    under.fillStyle(sick, 0.5 * k).fillEllipse(cx, cy, w * 0.6, w * 0.6 * FLAT);
    glow.fillStyle(sheen, 0.3 * k).fillEllipse(cx - w * 0.12, cy - w * 0.06, w * 0.5, w * 0.2);
    for (let i = 0; i < 4; i++) {
      const r = w * 0.4 * hash01(i, 43);
      const side = hash01(i, 41) < 0.5 ? -1 : 1;
      under.fillStyle(murk, 0.3 * k).fillCircle(cx + side * r, cy + (hash01(i, 47) - 0.5) * w * 0.3, 1.4);
    }
  }
  if (pose.sac > 0) {
    // The sac: a flat shadow, a squashing sallow body, a dull wet highlight.
    const t = reduced ? SLIME_STATIC_T : p.t;
    const sq = Math.sin(t * 5) * pose.wobble * 0.12;
    const rx = RADIUS * pose.sac * (1 + sq);
    const ry = RADIUS * pose.sac * (1 - sq) * 0.85;
    under.fillStyle(murk, 0.4 * k).fillEllipse(cx, cy + 4, rx * 2.1, rx * 2.1 * FLAT * 0.7);
    under.fillStyle(murk, 0.9 * k).fillEllipse(cx, cy - ry * 0.3, rx * 2.14, ry * 2.14);
    under.fillStyle(sick, k).fillEllipse(cx, cy - ry * 0.3, rx * 2, ry * 2);
    under.fillStyle(goo, 0.55 * k).fillEllipse(cx, cy - ry * 0.1, rx * 1.2, ry * 1.1);
    glow.fillStyle(sheen, 0.4 * k).fillEllipse(cx - rx * 0.3, cy - ry * 0.7, rx * 0.7, ry * 0.4);
  }
  if (pose.globs > 0) {
    // Three globs thrown to fixed angles (left, right, up), each a blob with a pale tip.
    const spread = 115 * pose.globs;
    const dirs = [{ x: -1, y: 0.2 }, { x: 1, y: 0.2 }, { x: 0, y: -0.9 }];
    for (const [i, d] of dirs.entries()) {
      const gx = cx + d.x * spread;
      const gy = cy + d.y * spread * FLAT;
      under.fillStyle(murk, 0.85 * k).fillCircle(gx, gy + 2, 22 - i * 2);
      under.fillStyle(goo, 0.95 * k).fillCircle(gx, gy, 19 - i * 2);
      glow.fillStyle(sheen, 0.5 * k).fillCircle(gx - 3, gy - 4, 6);
    }
  }
}

/**
 * Which pose a slime shows. `phase.arm` below 1 is the cast; once armed it idles; over the last ticks of its life
 * (`phase.urgency` 0 to 1) it is the death pose fading out. `burst` forces the trigger (the moment it pops).
 */
export function slimeStateOf(phase: TrapPhase, burst = false): { state: SlimeState; fade: number } {
  if (burst) return { state: 'trigger', fade: 1 - phase.urgency };
  if (phase.arm < 1) return { state: 'cast', fade: 1 };
  if (phase.urgency > 0) return { state: 'death', fade: 1 - phase.urgency };
  return { state: 'idle', fade: 1 };
}

/** The slime as a `TrapPainter`-shaped function. Reduced motion arrives as the frozen clock (t = SLIME_STATIC_T). */
export function paintBloatSlimeTrap(under: Gfx, glow: Gfx, cx: number, cy: number, p: TrapPhase, a: number, base: number, burst = false): void {
  const { state, fade } = slimeStateOf(p, burst);
  paintBloatSlime(under, glow, cx, cy, p, a, base, state, p.t === SLIME_STATIC_T, fade);
}

/** Sticky floor span (ticks); mirrors SLIME_LINGER_TICKS without importing sim data. */
const STICKY_TICKS = 60;

/**
 * The view only sees `lifeLeft`, not the sticky entry's `armAt -1`. A burst turns the slot into a floor of at most STICKY_TICKS life, so
 * life dropping at once (by more than a tick) into that span marks the burst; it stays latched while life does not rise.
 * `prevLife` is -1 for a slot not seen before.
 */
export function slimeBurstLatched(prevLife: number, prevLatched: boolean, life: number, armLeft: number): boolean {
  if (armLeft > 0 || life > STICKY_TICKS || life <= 0) return false;
  if (prevLatched) return life <= prevLife; // several frames can draw within one tick
  return prevLife > 0 && prevLife - life > 1;
}
