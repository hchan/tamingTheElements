// Pure helpers of the fun-metrics reducer (tools/sim/fun-metrics.ts): percentile, rounding, trap-trigger classification
// and the damage-by-ability summary. No sim access.
import { TrapKind } from '../../src/core/data/arcade';

export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
}

export const r3 = (n: number): number => Math.round(n * 1000) / 1000;

export interface TrapCounts { trapHits: number; trapTimeouts: number; trapPuddleDryups: number; trapDouses: number }

/** Classify one trapTriggered event (reason 0 hit, 1 expiry, else doused) into the running counts. */
export function countTrapTrigger(count: TrapCounts, reason: number, trap: number | undefined): void {
  if (reason === 0) count.trapHits++;
  else if (reason === 1) {
    if (trap === TrapKind.puddle) count.trapPuddleDryups++;
    else count.trapTimeouts++;
  }
  else count.trapDouses++;
}

/** Damage-by-ability totals plus the inverse-Simpson diversity and top share. */
export function summariseDamage(dmg: Record<string, number>): { damageByAbility: Record<string, number>; diversity: number; topSourceShare: number } {
  const total = Object.values(dmg).reduce((x, y) => x + y, 0);
  const shares = Object.values(dmg).map((v) => (total === 0 ? 0 : v / total));
  const sq = shares.reduce((x, p) => x + p * p, 0);
  return {
    damageByAbility: Object.fromEntries(Object.entries(dmg).map(([k, v]) => [k, r3(v)])),
    diversity: sq === 0 ? 0 : r3(1 / sq),
    topSourceShare: r3(shares.reduce((m, p) => Math.max(m, p), 0)),
  };
}
