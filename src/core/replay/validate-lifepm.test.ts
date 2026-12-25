import { describe, expect, it } from 'vitest';
import { parseReplayChecked } from './validate';

function replay(lifePm?: unknown): string {
  const member = { character: 'curomo', xp: 10, ...(lifePm === undefined ? {} : { lifePm }) };
  return JSON.stringify({
    header: { simVersion: 1, seed: 7, flags: '', setup: { chapter: 3, difficulty: 1, p1: [member], p2: [member] }, tickCount: 100 },
    inputs: [[0, 100], [0, 100]],
    hashes: [1, 2],
    finalHash: 3,
  });
}

describe('validateReplay lifePm', () => {
  // Recordings hold whole per-mille values: the Survival carry is floored into 1..1000; core setups may also record 0.
  it.each([undefined, 0, 1, 420, 500, 999, 1000])('loads %s', (lifePm) => {
    expect(parseReplayChecked(replay(lifePm)).ok).toBe(true);
  });

  it.each([-5, -1, 1001, 1e9, 500.5, '500', '', null, true, {}, [500]])('refuses %j', (lifePm) => {
    expect(parseReplayChecked(replay(lifePm))).toEqual({ ok: false, message: 'The replay is invalid: player team has an invalid lifePm value.' });
  });

  it('checks the enemy team too', () => {
    const only = JSON.parse(replay()) as { header: { setup: { p2: Record<string, unknown>[] } } };
    only.header.setup.p2 = [{ character: 'curomo', xp: 10, lifePm: 'full' }];
    expect(parseReplayChecked(JSON.stringify(only))).toEqual({ ok: false, message: 'The replay is invalid: enemy team has an invalid lifePm value.' });
  });
});
