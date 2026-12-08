import { hash01 } from './grim-fx';
import { TAU } from './tau';

/**
 * Chaos Orb cast cue (view only): a violet gather flash at the caster's hand before the orb appears. Violet motes are drawn in
 * towards a hand point in front of the caster while a soft glow swells, then a short flash. The orb has no sim cast event, so the
 * view reads a rise of the action-bar slot's `readyTick` (as the roster24 casts do). Pure geometry; reduced motion draws one
 * still glow at mid-life and no motes.
 */
export const CHAOS_SPRITE = 'chaosOrb';
export const CHAOS_TICKS = 14;
export const CHAOS_COLOR = 0xa99cc4;

export interface ChaosGather {
  /** Hand point the motes gather on. */
  readonly hand: { x: number; y: number };
  /** Glow radius (swells towards the end), and flash alpha (peaks at the end; 0 under reduced motion). */
  readonly glow: number;
  readonly flash: number;
  readonly motes: readonly { x: number; y: number; r: number }[];
  readonly alpha: number;
}

/** The cue `age` view ticks after the cast at (x, y) facing dir8 `dir` (0 east, 4 west); undefined once over or before it. */
export function chaosGather(x: number, y: number, dir: number, age: number, reduced: boolean): ChaosGather | undefined {
  if (age < 0 || age > CHAOS_TICKS) return undefined;
  const side = dir >= 3 && dir <= 5 ? -1 : 1;
  const hand = { x: x + side * 22, y: y - 4 };
  const t = reduced ? 0.5 : age / CHAOS_TICKS;
  const motes: { x: number; y: number; r: number }[] = [];
  if (!reduced) {
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU + hash01(i, 91) * 0.6;
      const d = (1 - t) * (26 + hash01(i, 92) * 14);
      motes.push({ x: hand.x + Math.cos(ang) * d, y: hand.y + Math.sin(ang) * d, r: 1.5 + hash01(i, 93) * 1.2 });
    }
  }
  return { hand, glow: 4 + t * 9, flash: reduced ? 0 : t > 0.7 ? (t - 0.7) / 0.3 : 0, motes, alpha: reduced ? 0.7 : 1 - t * 0.3 };
}

/** Minimal slice of Phaser Graphics the painter uses (keeps the painter unit-testable). */
export interface ChaosPen {
  fillStyle(color: number, alpha: number): ChaosPen;
  fillCircle(x: number, y: number, r: number): ChaosPen;
}

/** Paints a gather onto the glow (additive) layer. */
export function paintChaosGather(glow: ChaosPen, g: ChaosGather): void {
  glow.fillStyle(CHAOS_COLOR, 0.22 * g.alpha).fillCircle(g.hand.x, g.hand.y, g.glow * 1.8);
  glow.fillStyle(CHAOS_COLOR, 0.55 * g.alpha).fillCircle(g.hand.x, g.hand.y, g.glow);
  if (g.flash > 0) glow.fillStyle(0xffffff, 0.5 * g.flash).fillCircle(g.hand.x, g.hand.y, g.glow * 0.6);
  for (const m of g.motes) glow.fillStyle(CHAOS_COLOR, 0.85 * g.alpha).fillCircle(m.x, m.y, m.r);
}
