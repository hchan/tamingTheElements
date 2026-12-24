import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { updateLaneState, type QueueStatus } from '../../tools/ci/pc-probe-queue';
import { INTERVAL_S } from '../../tools/ci/detect-tick';
import { lastNightlyPassMs } from '../../tools/ci/slo-check';
import { applyAcks, evaluate, exitCodeFor, gateMisses, isAcked, type Finding, type SloFacts, type SloTable } from '../../tools/ci/slo-logic';

const table = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as SloTable;
interface Fixture { main: { sha: string; at: string }[]; verdicts: { sha: string; at: string; verdict: string }[]; queued: { sha: string; at: string }[] }
const fx = JSON.parse(readFileSync('tests/repo/fixtures/slo/2026-12-01.json', 'utf8')) as Fixture;
/** Local wall-clock "YYYY-MM-DDTHH:MM" to epoch ms (Node-local, offset 0), so the test does not depend on the machine's time zone. */
const ms = (s: string): number => { const [d, t] = s.split('T') as [string, string]; const [y, mo, da] = d.split('-').map(Number) as [number, number, number]; const [h, mi] = t.split(':').map(Number) as [number, number]; return new Date(y, mo - 1, da, h, mi).getTime(); };
const facts = (now: string, over: Partial<SloFacts> = {}): SloFacts => ({
  nowMs: ms(now), localOffsetMin: 0,
  mainLog: fx.main.map((c) => ({ sha: c.sha, ms: ms(c.at) })),
  verdicts: fx.verdicts.map((v) => ({ sha: v.sha, endedMs: ms(v.at), verdict: v.verdict })),
  ...over,
});
const pick = (f: SloFacts, stage: string): Finding => {
  const x = evaluate(f, table).find((y) => y.stage === stage);
  if (!x) throw new Error(stage);
  return x;
};
const gate = (f: SloFacts): Finding => pick(f, 'gate');

describe('slo gate slots (replay 2026-12-01)', () => {
  it('slot 10:00 missed once it closes: warn', () => {
    const g = gate(facts('2026-12-01T11:05'));
    expect(g.missed).toBe(1);
    expect(g.level).toBe('warn');
  });
  it('slots 10:00 and 11:00 missed: breach after 11:00', () => {
    const g = gate(facts('2026-12-01T12:05'));
    expect(g.missed).toBe(2);
    expect(g.level).toBe('breach');
    expect(exitCodeFor([g])).toBe(31);
  });
  it('12:00 missed too: escalate', () => {
    const g = gate(facts('2026-12-01T13:05'));
    expect(g.missed).toBe(3);
    expect(g.level).toBe('escalate');
    expect(exitCodeFor([g])).toBe(32);
  });
  it('a slot with only a queued job is a miss (queued rows never serve)', () => {
    expect(fx.queued.length).toBeGreaterThan(0);
    expect(gateMisses(facts('2026-12-01T12:05'), table.params).map((m) => m.label)).toEqual(['12-01 11:00', '12-01 10:00']);
  });
  it('a not-run verdict does not serve its slot', () => {
    expect(gateMisses(facts('2026-12-01T11:05'), table.params)).toHaveLength(1);
  });
  it('a pass or red verdict inside the slot serves it and ends the streak', () => {
    const f = facts('2026-12-01T13:05', { verdicts: [...facts('2026-12-01T13:05').verdicts, { sha: 'e555', endedMs: ms('2026-12-01T12:20'), verdict: 'red' }] });
    expect(gate(f).missed).toBe(0);
  });
  it('main unchanged since the last verdict: not owed, however old', () => {
    const f = facts('2026-12-01T15:05', { mainLog: [{ sha: 'b222', ms: ms('2026-12-01T08:40') }] });
    expect(gate(f).missed).toBe(0);
  });
  it('slots before 07:00 and after 22:59 are not counted; night does not break the streak', () => {
    const f = facts('2026-12-02T08:05', { verdicts: [{ sha: 'z000', endedMs: ms('2026-11-30T21:40'), verdict: 'pass' }] });
    expect(gateMisses(f, table.params).length).toBe(16);
    expect(gateMisses(f, table.params).every((m) => !/ (0[0-6]|23):00$/.test(m.label))).toBe(true);
  });
});

describe('slo other stages', () => {
  const now = '2026-12-01T12:05';
  const find = pick;
  it('nightly pending over maxRunH by day is a miss; the same age at night is not', () => {
    expect(find(facts(now, { nightly: { state: 'pending', startedMs: ms('2026-12-01T08:30') } }), 'nightly').missed).toBe(1);
    expect(find(facts('2026-12-01T02:05', { nightly: { state: 'pending', startedMs: ms('2026-11-30T23:00') } }), 'nightly').missed).toBe(0);
    expect(find(facts(now, { nightly: { state: 'pending', startedMs: ms('2026-12-01T10:30') } }), 'nightly').missed).toBe(0);
  });
  it('nightly pending past 07:00 is a miss', () => {
    expect(find(facts('2026-12-01T07:05', { nightly: { state: 'pending', startedMs: ms('2026-11-30T23:00') } }), 'nightly').missed).toBe(1);
  });
  it('push: diagnose exit 20 is a miss, 0 is not', () => {
    expect(find(facts(now, { diagnoseExit: 20 }), 'push').missed).toBe(1);
    expect(find(facts(now, { diagnoseExit: 0 }), 'push').missed).toBe(0);
  });
  it('push: every unpushed night counts (2 breach, 3 escalate), not capped at 1', () => {
    expect(find(facts(now, { diagnoseExit: 20, unpushedNights: 2 }), 'push').level).toBe('breach');
    const p = find(facts(now, { diagnoseExit: 21, unpushedNights: 3 }), 'push');
    expect(p.missed).toBe(3);
    expect(p.level).toBe('escalate');
  });
  it('nightly: a not-run night is a miss, 2 in a row is a breach', () => {
    const ns = { state: 'not-run', startedMs: ms('2026-12-01T01:00') };
    expect(find(facts(now, { nightly: ns }), 'nightly').level).toBe('warn');
    const n = find(facts(now, { nightly: ns, nightlyNotRunStreak: 2 }), 'nightly');
    expect(n.missed).toBe(2);
    expect(n.level).toBe('breach');
  });
  it('nightly: nights since the last passing run count, reds and a not-run night included', () => {
    const u = (iso: string): number => Date.parse(`${iso}Z`);
    const f = facts('2026-12-02T03:40', { nowMs: u('2026-12-02T03:40'), nightly: { state: 'not-run', startedMs: u('2026-12-01T17:44') }, lastNightlyPassMs: u('2026-11-27T16:46') });
    const n = find(f, 'nightly');
    expect(n.missed).toBe(4);
    expect(n.level).toBe('escalate');
    expect(n.cause).toContain('without a passing run (last pass 2026-11-27)');
    expect(find(facts('2026-12-02T03:40', { nowMs: u('2026-12-02T03:40'), lastNightlyPassMs: u('2026-12-01T20:00') }), 'nightly').missed).toBe(0);
  });
  it('lastNightlyPassMs: pass or known-red-only, important tier counts, rest tier and new reds do not', () => {
    const sha = (c: string): string => c.repeat(40);
    const row = (c: string, state: string, at: string, extra: Record<string, unknown> = {}): string =>
      JSON.stringify({ schema: 1, state, sha: sha(c), rawId: c, startedAt: at, finishedAt: at, exit: 0, ranOn: '', failed: [], flaky: [], unrecorded: [], reason: '', ...extra });
    const red = { failed: [{ file: 'a.spec.ts', title: 't' }], unrecorded: [{ file: 'a.spec.ts', title: 't' }] };
    const lines = [row('a', 'pass', '2026-11-27T16:00:00.000Z'), row('b', 'red', '2026-11-28T09:00:00.000Z', red), row('c', 'pass', '2026-11-29T09:00:00.000Z', { tier: 'rest' })];
    expect(lastNightlyPassMs(lines)).toBe(Date.parse('2026-11-27T16:00:00.000Z'));
    expect(lastNightlyPassMs([...lines, row('d', 'pass', '2026-11-30T09:00:00.000Z', { tier: 'important' })])).toBe(Date.parse('2026-11-30T09:00:00.000Z'));
    expect(lastNightlyPassMs([...lines, row('e', 'red', '2026-11-30T09:00:00.000Z', { failed: red.failed })])).toBe(Date.parse('2026-11-30T09:00:00.000Z'));
  });
  it('push: diagnose exit 22 (unknown or timed out) is at least a warn, never ok', () => {
    expect(find(facts(now, { diagnoseExit: 22 }), 'push').level).toBe('warn');
  });
  it('merge lock held over 20 min is a breach', () => {
    const m = find(facts(now, { mergeLockHeldMs: 21 * 60_000 }), 'merge');
    expect(m.level).toBe('breach');
    expect(find(facts(now, { mergeLockHeldMs: 19 * 60_000 }), 'merge').level).toBe('ok');
  });
  it('lanes stay unknown (ok) without a snapshot', () => {
    expect(find(facts(now), 'lanes').cause).toMatch(/unknown/);
  });
  describe('lanes from two snapshots', () => {
    const q = (queued: number, running: number): QueueStatus => ({ 'cpu-unit': { queued: Array<object>(queued).fill({}), running: Array<object>(running).fill({ owner: 'x' }) } });
    const run = (gapMin: number, second: QueueStatus): Finding => {
      const t0 = ms(now);
      const s1 = updateLaneState(undefined, q(3, 0), t0);
      const s2 = updateLaneState(s1, second, t0 + gapMin * 60_000);
      const stuck = Object.entries(s2.lanes).map(([lane, v]) => ({ lane, sinceMs: v.sinceMs, reason: v.reason }));
      return find(facts(now, { nowMs: t0 + gapMin * 60_000, lanes: { stuck, gatePlaceSinceMs: s2.gate?.sinceMs } }), 'lanes');
    };
    it('queued 3, running 0 for 25 min is a breach', () => { expect(run(25, q(3, 0)).level).toBe('breach'); });
    it('the same for 15 min is not', () => { expect(run(15, q(3, 0)).level).toBe('ok'); });
    it('a running job clears it', () => { expect(run(25, q(3, 1)).level).toBe('ok'); });
    it('a gate job at place > 1 for over 30 min warns', () => {
      const t0 = ms(now);
      const s = updateLaneState(updateLaneState(undefined, q(0, 1), t0, 3), q(0, 1), t0 + 31 * 60_000, 3);
      expect(find(facts(now, { nowMs: t0 + 31 * 60_000, lanes: { stuck: [], gatePlaceSinceMs: s.gate?.sinceMs } }), 'lanes').level).toBe('warn');
    });
  });
});

describe('slo table and acks', () => {
  it('every row has the 1/2/3 thresholds and a verbatim cadence', () => {
    const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');
    for (const r of table.rows) {
      expect([r.warn, r.breach, r.escalate]).toEqual([1, 2, 3]);
      expect(doc).toContain(`| ${r.cadence} |`);
    }
  });
  it('an ack covers its count; a higher count un-acks; unacked worst decides the exit', () => {
    const g = gate(facts('2026-12-01T12:05'));
    const acks = { gate: { missed: 2, note: 'resubmitted', at: 'x' } };
    expect(isAcked(2, acks.gate)).toBe(true);
    expect(isAcked(3, acks.gate)).toBe(false);
    expect(exitCodeFor(applyAcks([g], acks))).toBe(0);
    const g3 = gate(facts('2026-12-01T13:05'));
    expect(exitCodeFor(applyAcks([g3], acks))).toBe(32);
  });
});

describe('slo ahead ack', () => {
  const ahead = (n: number): Finding => ({ stage: 'ahead', missed: n, level: 'breach', cause: 'c', next: 'n', acked: false });
  const ack = { ahead: { missed: 318, note: 'blocked', at: 'x', origin: 'sha1' } };
  it('holds while the count grows and origin/main is unchanged', () => {
    expect(applyAcks([ahead(331)], ack, 'sha1')[0]?.acked).toBe(true);
  });
  it('expires when origin/main moves', () => {
    expect(applyAcks([ahead(331)], ack, 'sha2')[0]?.acked).toBe(false);
  });
  it('keeps the count rule for other stages and for an ahead ack without origin', () => {
    const g = { gate: { missed: 2, note: 'n', at: 'x', origin: 'sha1' } };
    expect(applyAcks([{ ...ahead(3), stage: 'gate' }], g, 'sha1')[0]?.acked).toBe(false);
    expect(applyAcks([ahead(331)], { ahead: { missed: 318, note: 'n', at: 'x' } }, 'sha1')[0]?.acked).toBe(false);
  });
});

describe('slo detect stage', () => {
  const now = '2026-12-01T12:00';
  const detect = (d: SloFacts['detect']): Finding => pick(facts(now, { detect: d }), 'detect');
  const maxAgeMs = 2 * INTERVAL_S * 1000;
  it('no detect-runs.json is a detect miss', () => {
    const f = detect({ lastRunMs: undefined, maxAgeMs });
    expect(f.level).toBe('breach');
    expect(f.cause).toContain('no detect-runs.json');
  });
  it('a run older than 2x INTERVAL_S is a miss', () => {
    expect(detect({ lastRunMs: ms(now) - maxAgeMs - 1000, maxAgeMs }).level).toBe('breach');
  });
  it('a fresh run is ok', () => {
    expect(detect({ lastRunMs: ms(now) - 60_000, maxAgeMs }).level).toBe('ok');
  });
});

describe('slo rest finding cause', () => {
  it('a not-run rest status with a job id says the job was submitted and did not finish, never "submit did not run"', () => {
    const f = facts('2026-12-23T03:30', { rest: { state: 'not-run', startedMs: ms('2026-12-20T10:00'), reason: 'router exit 124', rawId: 'raw-20261220-170007-full-1eadcc' } });
    const r = pick(f, 'rest');
    expect(r.missed).toBe(1);
    expect(r.cause).toContain('submitted as raw-20261220-170007-full-1eadcc but the PC job did not finish (router exit 124');
    expect(r.cause).not.toContain('submit did not run');
  });
  it('a not-run rest status names the failed submit and its reason, not "not collected"', () => {
    const f = facts('2026-12-12T03:30', { rest: { state: 'not-run', startedMs: ms('2026-12-06T10:00'), reason: 'precheck failed at c7e7fa5; not submitted' } });
    const r = pick(f, 'rest');
    expect(r.missed).toBe(1);
    expect(r.cause).toContain('not-run (submit did not run: precheck failed at c7e7fa5; not submitted)');
    expect(r.cause).not.toContain('not collected');
  });
  it('a not-run rest cause dates the record, so an old sha is not mistaken for a fresh run', () => {
    const r = pick(facts('2026-12-12T03:30', { rest: { state: 'not-run', startedMs: ms('2026-12-06T10:00'), reason: 'precheck failed at c7e7fa5; not submitted' } }), 'rest');
    expect(r.cause).toContain('from the 2026-12-06 slot');
  });
});
