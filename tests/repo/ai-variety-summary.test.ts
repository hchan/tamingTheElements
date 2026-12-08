import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe as suite, expect, it } from 'vitest';
import { describe, load, type Tournament } from '../../tools/sim/ai-variety-summary';

const fixture: Tournament = {
  matches: 10,
  ranking: [
    { race: 'fire', winRate: 0.7 },
    { race: 'water', winRate: 0.4 },
  ],
  pairs: [
    { a: 'fire', b: 'water', endReasons: { ko: 3, timeout: 1, stalemate: 2 }, meanTicks: 500, matches: 6 },
    { a: 'fire', b: 'air', endReasons: { ko: 3, timeout: 0, stalemate: 1 }, meanTicks: 1000, matches: 4 },
  ],
};

suite('ai-variety-summary', () => {
  it('describes stalemates, timeouts, spread, mean seconds and stall involvement', () => {
    // mean = (500*6 + 1000*4) / 10 / 50 = 14 s; spread = 70 - 40 = 30 pp; fire is in both stalemate pairs.
    expect(describe(fixture)).toBe(
      '10 matches, stalemates 3, timeouts 1, win spread 30pp, mean 14s; stall involvement fire:3 water:2 air:1',
    );
  });

  it('reports none when nothing stalled and tolerates an empty ranking', () => {
    const t: Tournament = {
      matches: 0,
      ranking: [],
      pairs: [{ a: 'x', b: 'y', endReasons: { ko: 1, timeout: 0, stalemate: 0 }, meanTicks: 0, matches: 0 }],
    };
    expect(describe(t)).toBe('0 matches, stalemates 0, timeouts 0, win spread 0pp, mean 0s; stall involvement none');
  });

  it('loads bare and wrapped tournament JSON and returns undefined for missing or bad files', () => {
    const scratch = resolve(import.meta.dirname, '../../.scratch');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'ai-var-'));
    writeFileSync(join(dir, 'bare.json'), JSON.stringify(fixture));
    writeFileSync(join(dir, 'wrapped.json'), JSON.stringify({ tournament: fixture }));
    writeFileSync(join(dir, 'bad.json'), '{nope');
    expect(load(dir, 'bare')).toEqual(fixture);
    expect(load(dir, 'wrapped')).toEqual(fixture);
    expect(load(dir, 'bad')).toBeUndefined();
    expect(load(dir, 'absent')).toBeUndefined();
  });
});
