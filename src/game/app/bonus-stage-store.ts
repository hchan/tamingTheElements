import { tester } from '../platform/tester/session';
import type { BonusTier } from './bonus-stage-model';

/** Bonus Stage rewards earned so far: its own key, never the tour run, settings or Classic save. */
export const BONUS_KEY = 'tte.tour.bonus.v1';

export interface BonusRewards {
  readonly gold: number;
  readonly silver: number;
  readonly bronze: number;
}

export const NO_REWARDS: BonusRewards = { gold: 0, silver: 0, bronze: 0 };

const count = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9999 ? n : 0);

/** The rewards in `storage` itself, without a tester run's page-memory ones; zeros when absent, corrupt or storage throws. */
export function savedRewards(storage: Pick<Storage, 'getItem'> | undefined): BonusRewards {
  try {
    const o: unknown = JSON.parse(storage?.getItem(BONUS_KEY) ?? '');
    if (typeof o !== 'object' || o === null) return NO_REWARDS;
    const r = o as Record<string, unknown>;
    return { gold: count(r['gold']), silver: count(r['silver']), bronze: count(r['bronze']) };
  } catch {
    return NO_REWARDS;
  }
}

/** Rewards as this page sees them: a tester run's own over the saved ones. */
export function loadRewards(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined): BonusRewards {
  return savedRewards(tester.recordStorage(storage));
}

/** A grant's outcome: the totals that are on disk, and false when the new medal did not get there. */
export interface RewardGrant {
  readonly totals: BonusRewards;
  readonly saved: boolean;
  /** This stage had been finished before, with a medal or without: two tabs can have the same stage open. */
  readonly already?: true;
  /** Cheats were used in the run, so the new medal is not stored. */
  readonly barred?: boolean;
}

/** The stages finished, newest last, with a medal or without: a key of its own, so the totals keep their shape. */
const PAID_KEY = 'tte.tour.bonus.paid';
/** How many of them are remembered; a run has three. */
const PAID_KEPT = 8;

/** Reads `PAID_KEY`; anything but a list of names there counts as none. */
function paidStages(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined): string[] {
  try {
    const o: unknown = JSON.parse(tester.recordStorage(storage)?.getItem(PAID_KEY) ?? '');
    return Array.isArray(o) ? o.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const withStage = (paid: readonly string[], stage: string): string => JSON.stringify([...paid, stage].slice(-PAID_KEPT));

/**
 * Adds one tier to the saved rewards, once for each `stage` named: the first finish closes it, even with no medal. When
 * storage is missing or refuses, the totals stay as they were and `saved` is false for a medal.
 */
export function grantReward(real: Pick<Storage, 'getItem' | 'setItem'> | undefined, tier: BonusTier, stage?: string): RewardGrant {
  const storage = tester.recordStorage(real);
  const cur = loadRewards(storage);
  const paid = paidStages(storage);
  if (stage !== undefined && paid.includes(stage)) return { totals: cur, saved: true, already: true };
  if (tier === 'none') {
    try {
      if (stage !== undefined) storage?.setItem(PAID_KEY, withStage(paid, stage));
    } catch {
      // No medal, so nothing the player can lose.
    }
    return { totals: cur, saved: true };
  }
  if (!storage) return { totals: cur, saved: false };
  const next = { ...cur, [tier]: Math.min(9999, cur[tier] + 1) };
  try {
    storage.setItem(BONUS_KEY, JSON.stringify(next));
    if (stage !== undefined) storage.setItem(PAID_KEY, withStage(paid, stage));
  } catch {
    // The medal may be on disk with its stage unnamed: then it is saved all the same.
    const now = loadRewards(storage);
    return { totals: now, saved: now[tier] === next[tier] };
  }
  return { totals: next, saved: true };
}
