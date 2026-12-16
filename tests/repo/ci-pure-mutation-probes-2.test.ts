// Cases added after hand-mutating pure helpers in tools/ci (slo-logic, coord-tick, pool-disk, pool-battery); see ideas/done/mutation-probe-slo-coord-1216.md.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { agentCountsLine, countMerges, staleMoveLineOf, starvedLine, STEPS, tick, type Runner } from '../../tools/ci/coord-tick';
import { FAKE_FREE_ENV, freeGb } from '../../tools/ci/pool-disk';
import { FAKE_BATTERY_ENV, batteryPct, parseBatteryPct } from '../../tools/ci/pool-battery';
import { evaluate, gateMisses, type Finding, type SloFacts, type SloTable } from '../../tools/ci/slo-logic';

const table = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as SloTable;
const ms = (s: string): number => { const [d, t] = s.split('T') as [string, string]; const [y, mo, da] = d.split('-').map(Number) as [number, number, number]; const [h, mi] = t.split(':').map(Number) as [number, number]; return new Date(y, mo - 1, da, h, mi).getTime(); };
const facts = (now: string, over: Partial<SloFacts> = {}): SloFacts => ({ nowMs: ms(now), localOffsetMin: 0, mainLog: [], verdicts: [], ...over });
const pick = (f: SloFacts, stage: string): Finding => {
  const x = evaluate(f, table).find((y) => y.stage === stage);
  if (!x) throw new Error(stage);
  return x;
};

describe('slo-logic boundaries (exactly at the limit is not a miss, except stuck lanes)', () => {
  const now = '2026-12-01T12:05';
  it('nightly pending exactly maxRunH by day is not late', () => {
    expect(pick(facts(now, { nightly: { state: 'pending', startedMs: ms('2026-12-01T09:05') } }), 'nightly').missed).toBe(0);
  });
  it('merge lock held exactly mergeLockMin is ok', () => {
    expect(pick(facts(now, { mergeLockHeldMs: table.params.mergeLockMin * 60_000 }), 'merge').level).toBe('ok');
  });
  it('a lane stuck exactly stuckMin is a breach; a gate job at place > 1 for exactly 30 min is still ok', () => {
    const since = ms(now) - table.params.stuckMin * 60_000;
    expect(pick(facts(now, { lanes: { stuck: [{ lane: 'gate', sinceMs: since, reason: 'queued' }] } }), 'lanes').level).toBe('breach');
    expect(pick(facts(now, { lanes: { stuck: [], gatePlaceSinceMs: ms(now) - 30 * 60_000 } }), 'lanes').level).toBe('ok');
  });
  it('a detector run exactly maxAgeMs old is ok', () => {
    expect(pick(facts(now, { detect: { lastRunMs: ms(now) - 600_000, maxAgeMs: 600_000 } }), 'detect').level).toBe('ok');
  });
  it('the slotLastHour slot (22:00) is a slot', () => {
    const f = facts('2026-12-01T23:05', { mainLog: [{ sha: 'a'.repeat(40), ms: ms('2026-12-01T20:00') }] });
    expect(gateMisses(f, table.params)[0]?.label).toBe('12-01 22:00');
  });
  it('the rest slot is judged exactly restWaitH after it starts', () => {
    const old = { state: 'pass', startedMs: ms('2026-11-29T10:30') };
    expect(pick(facts('2026-12-06T16:00', { rest: old }), 'rest').missed).toBe(1);
    expect(pick(facts('2026-12-06T15:59', { rest: old }), 'rest').missed).toBe(0);
  });
});

describe('coord-tick pure parts', () => {
  const run = (over: Record<string, [number, string]>): Runner => (cmd) => {
    const base: Record<string, [number, string]> = {
      [STEPS.disk]: [0, ''], [STEPS.probe]: [0, 'up'], [STEPS.gate]: [0, 'g'], [STEPS.show]: [0, ''], [STEPS.ledger]: [0, ''],
      [STEPS.diagnose]: [0, 'fine'], [`${STEPS.slo} 0`]: [0, ''], [STEPS.next]: [0, 'candidate a\ncandidate b\ncandidate c'], [STEPS.install]: [0, 'ok'],
    };
    const [code, out] = over[cmd] ?? base[cmd] ?? [99, cmd];
    return { code, out };
  };
  it('load1 of exactly 28 says launch nothing', () => {
    expect(tick({ run: run({}), load1: () => 28, mergesSinceLastTick: () => 0 })[0]).toBe('load1 28.0 (>= 28: launch nothing)');
  });
  it('two candidates are starved, three are not', () => {
    expect(starvedLine('candidate a\ncandidate b')).toContain('pool STARVED: 2 candidates');
    expect(starvedLine('candidate a\ncandidate b\ncandidate c')).toBeUndefined();
  });
  it('stale-ideas 0 prints no move line', () => {
    expect(staleMoveLineOf('stale-ideas 0: none')).toBeUndefined();
    expect(staleMoveLineOf('stale-ideas 2: a, b')).toContain('stale-ideas-move: 2');
  });
  it('diagnose exit 22 prints the UNAVAILABLE verdict', () => {
    const lines = tick({ run: run({ [STEPS.diagnose]: [22, 'x'], [`${STEPS.slo} 22`]: [0, ''] }), load1: () => 1, mergesSinceLastTick: () => 0 });
    expect(lines.join('\n')).toContain('nightly:diagnose exit 22: UNAVAILABLE (state unknown)');
  });
  it('a warn exit with no SLO lines still counts 1 in the summary', () => {
    const lines = tick({ run: run({ [`${STEPS.slo} 0`]: [30, 'boom'] }), load1: () => 1, mergesSinceLastTick: () => 0 });
    expect(lines.join('\n')).toContain('SLO warn 1');
  });
  it('a stamp under 4 hex chars is unknown, not a rev-list call', () => {
    const calls: string[] = [];
    expect(countMerges((c) => { calls.push(c); return { code: 0, out: '5' }; }, 'abc')).toEqual({ unknown: 'abc' });
    expect(calls).toEqual([]);
  });
  it('claims without a slug are not counted', () => {
    expect(agentCountsLine('[{"slug":""},{}]')).toBe('agents (live claims): 0 builders, 0 scouts');
  });
});

describe('pool-disk and pool-battery pure parts', () => {
  it('an empty fake-free override is ignored (df is measured)', () => {
    expect(freeGb('.', { [FAKE_FREE_ENV]: '' })).toBeGreaterThan(0);
  });
  it('parseBatteryPct reads 3 digits (100%)', () => {
    expect(parseBatteryPct('Now drawing from AC Power\n -InternalBattery-0 100%; charged')).toBe(100);
  });
  it('a fake battery value must be all digits', () => {
    expect(batteryPct({ [FAKE_BATTERY_ENV]: '12abc' }, 'linux')).toBeUndefined();
    expect(batteryPct({ [FAKE_BATTERY_ENV]: '12' }, 'linux')).toBe(12);
  });
});
