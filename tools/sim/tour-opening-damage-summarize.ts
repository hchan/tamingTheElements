// Pure summary of opening-damage rows; kept free of src imports so tests/repo can load it under the tools tsconfig.
export interface OpeningDamage {
  readonly seed: number;
  /** HP the player's team lost in the window, summed over its heroes (measurement). */
  readonly damage: number;
}

export function summarize(rows: readonly OpeningDamage[]): { min: number; max: number; mean: number } {
  if (rows.length === 0) throw new Error('summarize: no rows');
  const d = rows.map((r) => r.damage);
  return { min: Math.min(...d), max: Math.max(...d), mean: Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 10) / 10 };
}
