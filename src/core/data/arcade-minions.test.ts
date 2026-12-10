import { describe, expect, it } from 'vitest';
import {
  MINION_CAP_PER_TEAM, MINION_LIFE_TICKS, MINION_SUMMON_COST, MINION_UPKEEP_INTERVAL_TICKS, MINION_UPKEEP_PER_SECOND,
  canSummonMinion, minionExpired, minionExpiryTick, minionUpkeepAt,
} from './arcade-minions';

describe('temporary minion helpers', () => {
  it('expires exactly MINION_LIFE_TICKS after the summon', () => {
    const expiry = minionExpiryTick(100);
    expect(expiry).toBe(100 + MINION_LIFE_TICKS);
    expect(minionExpired(expiry, expiry - 1)).toBe(false);
    expect(minionExpired(expiry, expiry)).toBe(true);
  });

  it('refuses a summon at the cap or without energy', () => {
    expect(canSummonMinion(0, MINION_SUMMON_COST)).toBe(true);
    expect(canSummonMinion(MINION_CAP_PER_TEAM - 1, MINION_SUMMON_COST)).toBe(true);
    expect(canSummonMinion(MINION_CAP_PER_TEAM, MINION_SUMMON_COST)).toBe(false);
    expect(canSummonMinion(0, MINION_SUMMON_COST - 1)).toBe(false);
  });

  it('drains upkeep per live minion only on interval ticks', () => {
    expect(minionUpkeepAt(2, MINION_UPKEEP_INTERVAL_TICKS)).toBe(2 * MINION_UPKEEP_PER_SECOND);
    expect(minionUpkeepAt(2, MINION_UPKEEP_INTERVAL_TICKS + 1)).toBe(0);
    expect(minionUpkeepAt(0, MINION_UPKEEP_INTERVAL_TICKS)).toBe(0);
    expect(minionUpkeepAt(2, 0)).toBe(0);
  });
});
