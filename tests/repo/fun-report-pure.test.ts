import { describe, expect, it } from 'vitest';
import { type FunReport, funBands, raceWinRates } from '../../tools/sim/fun-report';
import type { FunSummary } from '../../tools/sim/fun-metrics';
import { RACES, xpForLevel } from '../../tools/sim/run-match-types';
const [R0, R1, R2] = RACES as readonly [string, string, string];

const summary = (o: Partial<FunSummary> = {}): FunSummary => ({ medianRoundSeconds: 40, timeOverRate: 0.1, stalemateRate: 0, medianFirstHitSeconds: 2, medianComboHits: 3, p90ComboHits: 6, ...o }) as FunSummary;
const report = (pairs: FunReport['pairs'], o: Partial<FunReport['options']> = {}, overall = summary()): FunReport => ({
  options: { ruleset: 'arcade', teamSize: 1, aiLevel: 1, seeds: 4, seed: 1, level: 1, all: false, ...o },
  overall,
  pairs,
});
const pair = (a: string, b: string, winsA: number, winsB: number): FunReport['pairs'][number] => ({ a, b, winsA, winsB, summary: summary() });

describe('raceWinRates (synthetic report)', () => {
  it('counts draws as half a win and rounds to 3 decimals', () => {
    const rates = raceWinRates(report([pair(R0, R1, 3, 0)]));
    // 4 seeds, 3 wins + 1 draw: fire (3 + 0.5) / 4, water (0 + 0.5) / 4.
    expect(rates).toEqual({ [R0]: 0.875, [R1]: 0.125 });
  });
  it('sums a race over several pairings and leaves out races with no game', () => {
    const rates = raceWinRates(report([pair(R0, R1, 4, 0), pair(R2, R0, 2, 2)]));
    expect(rates[R0]).toBe(0.75);
    expect(rates[R2]).toBe(0.5);
    expect(Object.keys(rates)).not.toContain('no-such-race');
  });
});

describe('funBands (synthetic report)', () => {
  const by = (r: FunReport, m: string) => funBands(r).find((b) => b.metric === m);
  it('judges every band inclusive of its limits', () => {
    const bands = funBands(report([]));
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.every((b) => b.ok)).toBe(true);
    expect(by(report([], {}, summary({ medianRoundSeconds: 25 })), 'round median s')?.ok).toBe(true);
    expect(by(report([], {}, summary({ medianRoundSeconds: 61 })), 'round median s')?.ok).toBe(false);
    expect(by(report([], {}, summary({ timeOverRate: 0.16 })), 'time-over rate')?.ok).toBe(false);
  });
  it('widens the round and stalemate bands for 2v2', () => {
    const o = summary({ medianRoundSeconds: 80, stalemateRate: 0.01 });
    expect(by(report([], { teamSize: 1 }, o), 'round median s')?.ok).toBe(false);
    expect(by(report([], { teamSize: 2 }, o), 'round median s')).toMatchObject({ ok: true, min: 45, max: 90 });
    expect(by(report([], { teamSize: 1 }, o), 'stalemate rate')?.ok).toBe(false);
    expect(by(report([], { teamSize: 2 }, o), 'stalemate rate')?.ok).toBe(true);
  });
  it('judges race win rates only with --all and at least one rate', () => {
    const pairs = [pair(R0, R1, 4, 0)];
    expect(by(report(pairs), 'worst race win rate')).toBeUndefined();
    expect(by(report([], { all: true }), 'worst race win rate')).toBeUndefined();
    const all = report(pairs, { all: true });
    expect(by(all, 'worst race win rate')).toMatchObject({ value: 0, ok: false });
    expect(by(all, 'best race win rate')).toMatchObject({ value: 1, ok: false });
  });
});

describe('xpForLevel piecewise table', () => {
  it('has the documented breakpoints', () => {
    expect([1, 4, 5, 9, 10, 14, 15, 20].map(xpForLevel)).toEqual([1, 4, 5, 17, 20, 44, 50, 100]);
  });
});
