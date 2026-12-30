/** A stored record that cannot be read is said to the player, and its text is set aside before anything writes over it. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { dailyBest, recordDailyResult } from '../platform/daily-challenge-record';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { recordSurvivalWins, survivalBest } from '../platform/survival-best';
import { grantReward } from './bonus-stage-store';

interface Case {
  readonly name: string;
  readonly key: string;
  readonly damaged: readonly string[];
  readonly healthy: string;
  readonly read: () => void;
  readonly write: () => void;
  readonly words: string;
}

const CASES: readonly Case[] = [
  {
    name: 'Bonus Stage medals',
    key: 'tte.tour.bonus.v1',
    damaged: ['{"gold":5,', '{"gold":"5","silver":2,"bronze":1}', 'null', '[]'],
    healthy: '{"gold":5,"silver":2,"bronze":1}',
    read: () => undefined,
    write: () => void grantReward(localStorage, 'bronze'),
    words: 'Bonus Stage medals',
  },
  {
    name: 'Survival best',
    key: 'tte.survivalBest',
    damaged: ['1x', '"12"', '-3', '2.5'],
    healthy: '12',
    read: () => void survivalBest(),
    write: () => { recordSurvivalWins(1); },
    words: 'Survival best',
  },
  {
    name: 'Daily Challenge results',
    key: 'tte.dailyChallengeBest',
    damaged: ['{"2026-12-01":{"won":true,', '[]', '{"2026-12-01":{"won":"yes","timeSec":3}}'],
    healthy: '{"2026-12-01":{"won":true,"timeSec":30}}',
    read: () => void dailyBest('2026-12-01'),
    write: () => { recordDailyResult('2026-12-30', { won: false, timeSec: 9 }); },
    words: 'Daily Challenge',
  },
  {
    name: 'Ladder rung',
    key: 'tte.climb',
    damaged: ['{"season":"2026-S4","rung":', '{"season":"2026-S4","rung":"9"}', '{"season":"2026-S4","rung":3,"others":[{"rung":8}]}'],
    healthy: '{"season":"2026-S4","rung":9}',
    read: () => void climbRung('2026-S4'),
    write: () => { recordClimbRung('2026-S4', 2); },
    words: 'Ladder',
  },
];

let heard: string[] = [];
let stop: () => void = () => undefined;

beforeEach(() => {
  localStorage.clear();
  resetNotices();
  heard = [];
  stop = onNotice((m) => heard.push(m));
});
afterEach(() => { stop(); });

describe.each(CASES)('damaged $name', ({ key, damaged, healthy, read, write, words }) => {
  it.each(damaged)('is said, and %s is kept when written over', (text) => {
    localStorage.setItem(key, text);
    write();
    expect(localStorage.getItem(`${key}.damaged`)).toBe(text);
    expect(heard).toHaveLength(1);
    expect(heard[0]).toContain(words);
    expect(heard[0]).toContain('could not be read');
  });

  it('is said once, however often it is read', () => {
    localStorage.setItem(key, 'oops{');
    read();
    write();
    read();
    write();
    expect(heard).toHaveLength(1);
  });

  it('says nothing about sound or absent data', () => {
    read();
    write();
    localStorage.setItem(key, healthy);
    read();
    write();
    expect(heard).toEqual([]);
    expect(localStorage.getItem(`${key}.damaged`)).toBeNull();
  });
});
