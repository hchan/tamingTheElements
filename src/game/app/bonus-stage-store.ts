import type { BonusTier } from './bonus-stage-model';
import type { TourStorage } from './tour-store';

/** Bonus Stage rewards earned so far: its own key, never the tour run, settings or Classic save. */
export const BONUS_KEY = 'tte.tour.bonus.v1';

export interface BonusRewards {
  readonly gold: number;
  readonly silver: number;
  readonly bronze: number;
}

export const NO_REWARDS: BonusRewards = { gold: 0, silver: 0, bronze: 0 };

const count = (n: unknown): number => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9999 ? n : 0);

/** Saved rewards; zeros when absent, corrupt or storage throws. */
export function loadRewards(storage: TourStorage | undefined): BonusRewards {
  try {
    const o: unknown = JSON.parse(storage?.getItem(BONUS_KEY) ?? '');
    if (typeof o !== 'object' || o === null) return NO_REWARDS;
    const r = o as Record<string, unknown>;
    return { gold: count(r['gold']), silver: count(r['silver']), bronze: count(r['bronze']) };
  } catch {
    return NO_REWARDS;
  }
}

/** Adds one tier to the saved rewards and returns the new totals (unchanged for `none` or when storage refuses). */
export function grantReward(storage: TourStorage | undefined, tier: BonusTier): BonusRewards {
  const cur = loadRewards(storage);
  if (tier === 'none') return cur;
  const next = { ...cur, [tier]: Math.min(9999, cur[tier] + 1) };
  try {
    storage?.setItem(BONUS_KEY, JSON.stringify(next));
  } catch {
    return cur;
  }
  return next;
}
