import { describe, expect, it } from 'vitest';
import {
  MINION_CAP_PER_TEAM, MINION_HP, MINION_LIFE_TICKS, MINION_SUMMON_COST, MINION_UPKEEP_INTERVAL_TICKS, MINION_UPKEEP_PER_SECOND,
  canSummonMinion, minionExpired, minionExpiryTick, minionUpkeepAt,
  MINIONS_ENABLED, MINIONS_DEFAULT, MINION_HERO_ROWS, MINION_ROWS, NO_MINIONS, type MinionRow,
} from './arcade-minions';
import { TrapKind } from './arcade-traps';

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

describe('minion foundation rows (dark)', () => {
  it('adds TrapKind.minion as 6 and ships the flag off with no hero rows', () => {
    expect(TrapKind.minion).toBe(6);
    expect(MINIONS_ENABLED).toBe(false);
    expect(Object.keys(MINION_HERO_ROWS)).toHaveLength(0);
    expect(MINIONS_DEFAULT).toBe(NO_MINIONS);
  });

  it('keeps every row integer, row 0 empty and the generic row in range', () => {
    for (const row of MINION_ROWS) for (const v of Object.values(row)) expect(Number.isInteger(v)).toBe(true);
    expect(Object.values(MINION_ROWS[0] as MinionRow).every((v) => v === 0)).toBe(true);
    const row = MINION_ROWS[1] as MinionRow;
    expect(row.hp).toBe(MINION_HP);
    expect(row.cooldown).toBeGreaterThanOrEqual(500);
    expect(row.cooldown).toBeLessThanOrEqual(700);
    expect(row.cap).toBeGreaterThanOrEqual(1);
    expect(row.cap).toBeLessThanOrEqual(2);
  });
});
