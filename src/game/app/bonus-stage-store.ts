import { tester } from '../platform/tester/session';
import { MEDALS_UNREADABLE, setAside } from '../platform/storage/set-aside';
import type { BonusTier } from './bonus-stage-model';

/** Bonus Stage rewards earned so far: its own key, never the tour run, settings or Classic save. */
export const BONUS_KEY = 'tte.tour.bonus.v1';

export interface BonusRewards {
  readonly gold: number;
  readonly silver: number;
  readonly bronze: number;
}

export const NO_REWARDS: BonusRewards = { gold: 0, silver: 0, bronze: 0 };

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9999;
const count = (n: unknown): number => (isCount(n) ? n : 0);

/**
 * The rewards in `storage` itself, without a tester run's page-memory ones; zeros when absent or storage throws. A damaged
 * count reads as zero, and then the stored text is set aside and the player told.
 */
export function savedRewards(storage: (Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>) | undefined): BonusRewards {
  let text: string | null;
  try {
    text = storage?.getItem(BONUS_KEY) ?? null;
  } catch {
    return NO_REWARDS;
  }
  if (text === null) return NO_REWARDS;
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    o = undefined;
  }
  const r = (typeof o === 'object' && o !== null ? o : {}) as Record<string, unknown>;
  if (![r['gold'], r['silver'], r['bronze']].every(isCount)) setAside(storage, BONUS_KEY, text, MEDALS_UNREADABLE);
  return { gold: count(r['gold']), silver: count(r['silver']), bronze: count(r['bronze']) };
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

/** Names `stage` as finished. Full storage takes no longer a list, so the oldest names make room: another tab must see this one. */
function markPaid(storage: Pick<Storage, 'setItem'>, paid: readonly string[], stage: string): void {
  for (let from = 0; from <= paid.length; from++) {
    try {
      storage.setItem(PAID_KEY, withStage(paid.slice(from), stage));
      return;
    } catch {
      // Try a shorter list.
    }
  }
}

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
    if (storage && stage !== undefined) markPaid(storage, paid, stage);
    return { totals: cur, saved: true };
  }
  if (!storage) return { totals: cur, saved: false };
  const next = { ...cur, [tier]: Math.min(9999, cur[tier] + 1) };
  try {
    storage.setItem(BONUS_KEY, JSON.stringify(next));
  } catch {
    const now = loadRewards(storage);
    return { totals: now, saved: now[tier] === next[tier] };
  }
  if (stage !== undefined) markPaid(storage, paid, stage);
  return { totals: next, saved: true };
}
