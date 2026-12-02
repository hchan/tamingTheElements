import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { updateLaneState, type QueueStatus } from '../../tools/ci/pc-probe-queue';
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
