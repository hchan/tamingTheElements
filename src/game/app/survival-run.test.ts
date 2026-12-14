import { describe, expect, it } from 'vitest';
import {
  SURVIVAL_MAX_LEVEL,
  survivalCarryLifePm,
  survivalFoes,
  survivalLevel,
  survivalShareLine,
} from './survival-run';

const POOL = [0, 1, 2, 3, 4, 5, 6, 7];

describe('survivalFoes', () => {
  it('is the same for a fixed seed and differs across seeds', () => {
    expect(survivalFoes(42, POOL, 0, 50)).toEqual(survivalFoes(42, POOL, 0, 50));
    expect(survivalFoes(42, POOL, 0, 50)).not.toEqual(survivalFoes(43, POOL, 0, 50));
  });
  it('has no repeats or mirrors over 50 rounds, for many seeds and players', () => {
    for (let seed = 0; seed < 40; seed++) {
      const player = seed % POOL.length;
      const foes = survivalFoes(seed, POOL, player, 50);
      expect(foes).toHaveLength(50);
      foes.forEach((f, i) => {
        expect(f).not.toBe(player);
        if (i > 0) expect(f).not.toBe(foes[i - 1]);
        expect(POOL).toContain(f);
      });
    }
  });
  it('works with the smallest legal pool and throws below it', () => {
    const foes = survivalFoes(1, [0, 1, 2], 0, 10);
    expect(foes.every((f, i) => f !== 0 && (i === 0 || f !== foes[i - 1]))).toBe(true);
    expect(() => survivalFoes(1, [0, 1], 0, 5)).toThrow();
  });
  it('returns nothing for zero rounds', () => {
    expect(survivalFoes(1, POOL, 0, 0)).toEqual([]);
  });
});

describe('survivalLevel', () => {
  it('holds the boundaries', () => {
    expect(survivalLevel(1)).toBe(1);
    expect(survivalLevel(5)).toBe(1);
    expect(survivalLevel(6)).toBe(2);
    expect(survivalLevel(10)).toBe(2);
    expect(survivalLevel(11)).toBe(3);
  });
  it('caps at the max level and floors bad input at 1', () => {
    expect(survivalLevel(46)).toBe(SURVIVAL_MAX_LEVEL);
    expect(survivalLevel(10000)).toBe(SURVIVAL_MAX_LEVEL);
    expect(survivalLevel(0)).toBe(1);
    expect(survivalLevel(-3)).toBe(1);
  });
});

describe('survivalCarryLifePm', () => {
  it('clamps 0 hp to 1', () => {
    expect(survivalCarryLifePm(0, 100)).toBe(1);
    expect(survivalCarryLifePm(-5, 100)).toBe(1);
  });
  it('gives 1000 at full hp and above', () => {
    expect(survivalCarryLifePm(100, 100)).toBe(1000);
    expect(survivalCarryLifePm(150, 100)).toBe(1000);
  });
  it('scales in between, rounding down', () => {
    expect(survivalCarryLifePm(50, 100)).toBe(500);
    expect(survivalCarryLifePm(1, 3)).toBe(333);
  });
  it('gives 1000 when maxHp is 0 or negative', () => {
    expect(survivalCarryLifePm(0, 0)).toBe(1000);
    expect(survivalCarryLifePm(10, 0)).toBe(1000);
    expect(survivalCarryLifePm(10, -4)).toBe(1000);
  });
});

describe('survivalShareLine', () => {
  it('says "1 win" for one and "wins" otherwise', () => {
    expect(survivalShareLine(1)).toBe('Survival: 1 win');
    expect(survivalShareLine(0)).toBe('Survival: 0 wins');
    expect(survivalShareLine(12)).toBe('Survival: 12 wins');
  });
  it('has no banned word', () => {
    expect(survivalShareLine(3)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
