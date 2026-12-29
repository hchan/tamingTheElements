/**
 * View-only cue for the bench heal (support-bench-heal.md "HUD cue"): a small plus in a bench chip corner.
 * Bright when a heal would be cast, dim while the shared support pool cools or, with magic on, the team cannot pay it.
 * Shape plus brightness, not colour alone.
 */
import { needsOrbsNote } from './magic-orbs';

export interface BenchHealPipView {
  /** Game ticks left on the shared support pool (0 ready). */
  readonly readyIn: number;
  readonly hasPartner: boolean;
  /** The partner is already at its `restCap`. */
  readonly full: boolean;
  /** This chip's hero is knocked out. */
  readonly dead: boolean;
  /** The team's magic pool in a match with magic on; undefined with it off. */
  readonly magic?: number | undefined;
}

/** Orbs a bench heal costs (mirrors `MAGIC_SPELLS[Heal]`; a test pins it). */
export const HEAL_ORBS = 1;

export type BenchHealPip = 'ready' | 'cooling';

/** Alpha of the plus per state (static: there is no pulse, so reduced motion needs no variant). */
export const BENCH_HEAL_PIP_ALPHA = { ready: 1, cooling: 0.35 } as const;

/** Which pip a bench chip shows, or undefined when a heal would do nothing (no partner, dead, already full). */
export function benchHealPip(v: BenchHealPipView): BenchHealPip | undefined {
  if (!v.hasPartner || v.dead || v.full) return undefined;
  const short = v.magic !== undefined && needsOrbsNote(HEAL_ORBS, v.magic) !== undefined;
  return v.readyIn > 0 || short ? 'cooling' : 'ready';
}

/** Plus-sign strokes (x1,y1,x2,y2) centred on (cx, cy) with arm length r. */
export function benchHealPlus(cx: number, cy: number, r: number): readonly [number, number, number, number][] {
  return [[cx - r, cy, cx + r, cy], [cx, cy - r, cx, cy + r]];
}
