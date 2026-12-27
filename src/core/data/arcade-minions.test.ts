import { describe, expect, it } from 'vitest';
import {
  MINION_CAP_PER_TEAM, MINION_HP, MINION_LIFE_TICKS, MINION_SUMMON_COST,
  canSummonMinion, minionExpired, minionExpiryTick,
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
});

describe('minion foundation rows', () => {
  it('adds TrapKind.minion as 6 and ships the flag on with only wispera mapped to a row (live since SIM_VERSION 184)', () => {
    expect(TrapKind.minion).toBe(6);
    expect(MINIONS_ENABLED).toBe(true);
    expect(MINION_HERO_ROWS).toEqual({ wispera: 2 });
    expect(MINIONS_DEFAULT).toBe(MINION_HERO_ROWS);
    expect(Object.keys(NO_MINIONS)).toHaveLength(0);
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
