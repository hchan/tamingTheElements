import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type FunReport, rosterRaces } from '../../tools/sim/fun-report';

// runGates calls funReport (real arcade matches, far too slow for a unit test); the fake below stands in for it.
const fake = vi.hoisted((): { report: unknown; calls: unknown[] } => ({ report: undefined, calls: [] }));
vi.mock('../../tools/sim/fun-report', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../tools/sim/fun-report')>();
  return {
    ...real,
    funReport: (o: unknown) => {
      fake.calls.push(o);
      return fake.report;
    },
  };
});

const { runGates, gatesPass, tightGates } = await import('../../tools/ci/fun-gates');

type Overall = Record<string, number>;
const GOOD: Overall = {
  matches: 10,
  medianSeconds: 30,
  medianRoundSeconds: 40,
  timeOverRate: 0.05,
  stalemateRate: 0,
  medianFirstHitSeconds: 2,
  medianComboHits: 2,
  p90ComboHits: 4,
  hitsPerMinute: 70,
  comebackRate: 0.6,
  multiHitComboShare: 0.2,
};
const report = (overall: Overall, pairs: FunReport['pairs'] = [{ a: rosterRaces(undefined)[0], b: rosterRaces(undefined)[1], winsA: 5, winsB: 5 } as FunReport['pairs'][number]]): FunReport =>
  ({ options: { seeds: 10, roster: undefined }, overall, pairs }) as unknown as FunReport;

describe('runGates with a faked funReport (tools/ci/fun-gates.ts)', () => {
  beforeEach(() => {
    fake.calls.length = 0;
  });

  it('all gates passing: every result ok, latency ok, gatesPass true', () => {
    fake.report = report(GOOD);
    const run = runGates(1, 10, 1);
    expect(run.teamSize).toBe(1);
    expect(run.results).toHaveLength(tightGates(1).length);
    expect(run.results.filter((r) => !r.ok)).toEqual([]);
    expect(run.latencyOk).toBe(true);
    expect(gatesPass([run])).toBe(true);
    expect(fake.calls[0]).toMatchObject({ ruleset: 'arcade', teamSize: 1, seeds: 10, seed: 1, all: true });
  });

  it('one gate failing: it is reported with its name and value, the others stay ok', () => {
    fake.report = report({ ...GOOD, hitsPerMinute: 500 });
    const run = runGates(1, 10, 1);
    const bad = run.results.filter((r) => !r.ok);
    expect(bad.map((r) => r.metric)).toEqual(['hits per minute']);
    expect(bad[0]?.value).toBe(500);
    expect(gatesPass([run])).toBe(false);
  });

  it('several gates failing: all are reported with their values', () => {
    fake.report = report({ ...GOOD, hitsPerMinute: 500, timeOverRate: 0.9, stalemateRate: 0.5 });
    const bad = runGates(1, 10, 1).results.filter((r) => !r.ok);
    expect(bad.map((r) => [r.metric, r.value])).toEqual(
      expect.arrayContaining([['hits per minute', 500], ['time-over rate', 0.9], ['stalemate rate', 0.5]]),
    );
    expect(bad).toHaveLength(3);
  });

  it('empty input (no pairs, no matches): no race rates, so the race gates fail and nothing passes silently', () => {
    fake.report = report({ ...GOOD, matches: 0 }, []);
    const run = runGates(1, 10, 1);
    const bad = run.results.filter((r) => !r.ok).map((r) => r.metric);
    expect(bad).toEqual(expect.arrayContaining(['worst race win rate', 'best race win rate']));
    expect(run.msPerSimSecond).toBeNaN();
    expect(run.latencyOk).toBe(false);
    expect(gatesPass([run])).toBe(false);
  });
});
