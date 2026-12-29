import { describe, expect, it } from 'vitest';
import { BONUS_KEY, NO_REWARDS, grantReward, loadRewards } from './bonus-stage-store';
import { memoryStorage } from './online-quick-kit';
import type { TourStorage } from './tour-store';

const mem = (init?: string): TourStorage => {
  const s = memoryStorage();
  if (init !== undefined) s.setItem(BONUS_KEY, init);
  return s;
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
    expect(grantReward(s, 'gold')).toEqual({ totals: { gold: 1, silver: 0, bronze: 0 }, saved: true });
    expect(grantReward(s, 'gold').totals).toEqual({ gold: 2, silver: 0, bronze: 0 });
    expect(grantReward(s, 'bronze').totals).toEqual({ gold: 2, silver: 0, bronze: 1 });
    expect(loadRewards(s)).toEqual({ gold: 2, silver: 0, bronze: 1 });
  });

  it('leaves totals unchanged for none and caps at 9999', () => {
    const s = mem('{"gold":9999,"silver":0,"bronze":0}');
    expect(grantReward(s, 'none')).toEqual({ totals: { gold: 9999, silver: 0, bronze: 0 }, saved: true });
    expect(grantReward(s, 'gold').totals.gold).toBe(9999);
  });

  it('closes a named stage finished with no medal, keeping the stages named by older saves', () => {
    const s = mem('{"gold":1,"silver":0,"bronze":0}');
    s.setItem('tte.tour.bonus.paid', '["7:3"]');
    expect(grantReward(s, 'none', '7:6')).toEqual({ totals: { gold: 1, silver: 0, bronze: 0 }, saved: true });
    expect(grantReward(s, 'gold', '7:6')).toEqual({ totals: { gold: 1, silver: 0, bronze: 0 }, saved: true, already: true });
    expect(grantReward(s, 'gold', '7:3').already).toBe(true);
    expect(grantReward(s, 'gold', '7:9').totals.gold).toBe(2);
  });

  it('has nothing to save for no medal, even when storage throws on write', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('full'); } } as unknown as TourStorage;
    expect(grantReward(s, 'none', '7:3')).toEqual({ totals: NO_REWARDS, saved: true });
  });

  it('returns the old totals, marked unsaved, when storage throws on write', () => {
    const s = {
      getItem: () => '{"gold":1,"silver":0,"bronze":0}',
      setItem: () => { throw new Error('full'); },
    } as unknown as TourStorage;
    expect(grantReward(s, 'silver')).toEqual({ totals: { gold: 1, silver: 0, bronze: 0 }, saved: false });
  });

  it('marks a medal unsaved when there is no storage at all, and none as nothing to save', () => {
    expect(grantReward(undefined, 'gold')).toEqual({ totals: NO_REWARDS, saved: false });
    expect(grantReward(undefined, 'none')).toEqual({ totals: NO_REWARDS, saved: true });
  });
});
