/**
 * View-only cue for the bench heal (support-bench-heal.md "HUD cue"): a small plus in a bench chip corner.
 * Bright when the shared support pool is ready, dim while it cools. Shape plus brightness, not colour alone.
 */
export interface BenchHealPipView {
  /** Game ticks left on the shared support pool (0 ready). */
  readonly readyIn: number;
  readonly hasPartner: boolean;
  /** The partner is already at its `restCap`. */
  readonly full: boolean;
  /** This chip's hero is knocked out. */
  readonly dead: boolean;
}

export type BenchHealPip = 'ready' | 'cooling';

/** Alpha of the plus per state (static: there is no pulse, so reduced motion needs no variant). */
export const BENCH_HEAL_PIP_ALPHA = { ready: 1, cooling: 0.35 } as const;

/** Which pip a bench chip shows, or undefined when a heal would do nothing (no partner, dead, already full). */
export function benchHealPip(v: BenchHealPipView): BenchHealPip | undefined {
  if (!v.hasPartner || v.dead || v.full) return undefined;
  return v.readyIn > 0 ? 'cooling' : 'ready';
}

/** Plus-sign strokes (x1,y1,x2,y2) centred on (cx, cy) with arm length r. */
export function benchHealPlus(cx: number, cy: number, r: number): readonly [number, number, number, number][] {
  return [[cx - r, cy, cx + r, cy], [cx, cy - r, cx, cy + r]];
}
