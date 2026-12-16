import { describe, expect, it } from 'vitest';
import {
  SURVIVAL_MAX_LEVEL,
  survivalAdvance,
  survivalAiLevel,
  survivalCarryLifePm,
  survivalFoes,
  survivalLevel,
  survivalBestNote,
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
    expect(foes).toHaveLength(10);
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

describe('survivalAiLevel', () => {
  it('maps rounds to ArcadePick levels at the edges', () => {
    expect(survivalAiLevel(1)).toBe('easy');
    expect(survivalAiLevel(15)).toBe('easy');
    expect(survivalAiLevel(16)).toBe('normal');
    expect(survivalAiLevel(35)).toBe('normal');
    expect(survivalAiLevel(36)).toBe('hard');
    expect(survivalAiLevel(99)).toBe('hard');
  });
});

describe('survivalAdvance', () => {
  it('a win carries the life, clamped to 1..1000; a loss drops it', () => {
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true, 420)).toEqual({ round: 2, wins: 1, over: false, lifePm: 420 });
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true, 0).lifePm).toBe(1);
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true, 5000).lifePm).toBe(1000);
    expect(survivalAdvance({ round: 2, wins: 1, over: false, lifePm: 420 }, false)).toEqual({ round: 2, wins: 1, over: true });
  });
  it('a non-finite carried life becomes full life', () => {
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true, NaN).lifePm).toBe(1000);
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true, Infinity).lifePm).toBe(1000);
  });
  it('advances on a win', () => {
    expect(survivalAdvance({ round: 1, wins: 0, over: false }, true)).toEqual({ round: 2, wins: 1, over: false });
  });
  it('ends the run on a loss and keeps the wins', () => {
    expect(survivalAdvance({ round: 4, wins: 3, over: false }, false)).toEqual({ round: 4, wins: 3, over: true });
  });
  it('does not change a run that is over', () => {
    const done = { round: 4, wins: 3, over: true };
    expect(survivalAdvance(done, true)).toEqual(done);
    expect(survivalAdvance(done, false)).toEqual(done);
  });
});

describe('survivalBestNote', () => {
  it('says New best! above the previous best, also for a first streak', () => {
    expect(survivalBestNote(3, 2)).toBe('New best!');
    expect(survivalBestNote(1, 0)).toBe('New best!');
  });
  it('shows the standing best on a tie or a lower run', () => {
    expect(survivalBestNote(2, 2)).toBe('Best: 2 wins');
    expect(survivalBestNote(1, 4)).toBe('Best: 4 wins');
    expect(survivalBestNote(0, 1)).toBe('Best: 1 win');
  });
  it('is silent for zero wins with no earlier best and uses no mode words', () => {
    expect(survivalBestNote(0, 0)).toBeUndefined();
    expect(`${survivalBestNote(5, 1) ?? ''} ${survivalBestNote(1, 5) ?? ''}`).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
