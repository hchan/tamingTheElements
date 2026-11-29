import { describe, expect, it } from 'vitest';
import { BONUS_KEY, NO_REWARDS, grantReward, loadRewards } from './bonus-stage-store';
import type { TourStorage } from './tour-store';

const mem = (init?: string): TourStorage => {
  const data = new Map<string, string>();
  if (init !== undefined) data.set(BONUS_KEY, init);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } } as TourStorage;
};

describe('bonus stage rewards store', () => {
  it('loads zeros when absent, corrupt or undefined storage', () => {
    expect(loadRewards(undefined)).toEqual(NO_REWARDS);
    expect(loadRewards(mem())).toEqual(NO_REWARDS);
    expect(loadRewards(mem('{nope'))).toEqual(NO_REWARDS);
    expect(loadRewards(mem('{"gold":-1,"silver":1.5,"bronze":"x"}'))).toEqual(NO_REWARDS);
  });

  it('grants and persists one tier at a time', () => {
    const s = mem();
    expect(grantReward(s, 'gold')).toEqual({ gold: 1, silver: 0, bronze: 0 });
    expect(grantReward(s, 'gold')).toEqual({ gold: 2, silver: 0, bronze: 0 });
    expect(grantReward(s, 'bronze')).toEqual({ gold: 2, silver: 0, bronze: 1 });
    expect(loadRewards(s)).toEqual({ gold: 2, silver: 0, bronze: 1 });
  });

  it('leaves totals unchanged for none and caps at 9999', () => {
    const s = mem('{"gold":9999,"silver":0,"bronze":0}');
    expect(grantReward(s, 'none')).toEqual({ gold: 9999, silver: 0, bronze: 0 });
    expect(grantReward(s, 'gold').gold).toBe(9999);
  });

  it('returns the old totals when storage throws on write', () => {
    const s = {
      getItem: () => '{"gold":1,"silver":0,"bronze":0}',
      setItem: () => { throw new Error('full'); },
    } as unknown as TourStorage;
    expect(grantReward(s, 'silver')).toEqual({ gold: 1, silver: 0, bronze: 0 });
  });
});
