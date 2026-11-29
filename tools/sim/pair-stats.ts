// Pure math for `summarize-partners.mts`: Wilson interval and the per-pair residual after the two race effects.

/** Wilson score interval for `w` wins in `n` games; z = 1.96 is 95 %. Returns fractions in 0..1 (n = 0 gives 0..1). */
export function wilson(w: number, n: number, z = 1.96): { lo: number; hi: number } {
  if (n <= 0) return { lo: 0, hi: 1 };
  const p = w / n, z2 = z * z, d = 1 + z2 / n;
  const c = (p + z2 / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return { lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
}

/**
 * Additive expectation for a pair's win rate from the two race effects (each a team win rate over every game the race is on a roster,
 * 0.5 = neutral): 0.5 + (ea - 0.5) + (eb - 0.5), clamped to 0..1.
 */
export function expectedPair(ea: number, eb: number): number {
  return Math.min(1, Math.max(0, ea + eb - 0.5));
}

export interface PairResidual { p: number; expected: number; residual: number; lo: number; hi: number; significant: boolean }

/** Observed pair rate vs the additive expectation; `significant` when the expectation lies outside the observed Wilson interval. */
export function pairResidual(w: number, n: number, ea: number, eb: number, z = 1.96): PairResidual {
  const p = n > 0 ? w / n : 0.5, expected = expectedPair(ea, eb), { lo, hi } = wilson(w, n, z);
  return { p, expected, residual: p - expected, lo, hi, significant: n > 0 && (expected < lo || expected > hi) };
}
