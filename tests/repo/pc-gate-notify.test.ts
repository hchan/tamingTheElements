import { mkdtempSync, readFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emitUnreadableStatus, HEARTBEAT_MIN, heartbeat, notice, notifyFile, NOTIFY_FILE_ENV, sloBreachLines } from '../../tools/ci/pc-gate-notify';
import { EMPTY_STATUS, type FailureInfo, type PcGateStatus } from '../../tools/ci/pc-gate-logic';
import { emitNotices, emitSloBreaches, readStored, type Deps, type StoredStatus } from '../../tools/ci/pc-gate';

const now = new Date('2026-11-30T12:00:00Z');
const failure: FailureInfo = { detail: ['src/game/app/online-ladder.test.ts:17:39 error unnecessary assertion'], tail: [], cause: null, stage: 'lint', exitCode: 1, rawId: 'raw-1', sha: 'abcdef1234' };
const red: PcGateStatus & { failure: FailureInfo } = { ...EMPTY_STATUS, sha: 'abcdef1234', state: 'red', failed: ['lint'], failure };

describe('notice formatter and dedupe', () => {
  it('RED line has sha, stage, first failing file:line and log, no bare red', () => {
    const n = notice({ now, status: red, lastKey: null, logPath: '/x/out/output.log' });
    expect(n?.line).toBe('2026-11-30T12:00:00.000Z pc-gate RED sha=abcdef1 stage=lint src/game/app/online-ladder.test.ts:17 run=raw-1 log=/x/out/output.log');
  });
  it('RED line names file:line (+N more), runId and e2e verdict', () => {
    const f: FailureInfo = { ...failure, stage: 'test', detail: ['FAIL test 177.3 s', 'FAIL tests/x.test.ts:12:3 > a', 'tests/y.test.ts:7 boom'] };
    const l = notice({ now, status: { ...red, failure: f, jobId: 'job-9' }, lastKey: null, logPath: null })?.line;
    expect(l).toContain('stage=test tests/x.test.ts:12 (+1) run=job-9 log=none');
    const e = notice({ now, status: { ...red, jobId: 'j', e2e: { code: 93, failing: [] } }, lastKey: null, logPath: null })?.line;
    expect(e).toContain('e2e=93 job-lost infra-lost next: treat the run as lost; resubmit once the PC is idle');
    expect(notice({ now, status: { ...red, e2e: { code: 1, failing: ['e2e/a.spec.ts:5'] } }, lastKey: null, logPath: null })?.line).toContain('e2e/a.spec.ts:5 (+1) run=raw-1 e2e=1 tests-failed');
  });
  it('same sha+stage is not repeated, a new stage is', () => {
    const first = notice({ now, status: red, lastKey: null, logPath: null });
    expect(notice({ now, status: red, lastKey: first?.key ?? null, logPath: null })).toBeNull();
    expect(notice({ now, status: { ...red, failure: { ...failure, stage: 'test' } }, lastKey: first?.key ?? null, logPath: null })).not.toBeNull();
  });
  it('GREEN only on recovery', () => {
    const pass: PcGateStatus = { ...EMPTY_STATUS, sha: 'bbbbbbb1', state: 'pass' };
    expect(notice({ now, status: pass, lastKey: null, logPath: null })).toBeNull();
    expect(notice({ now, status: pass, lastKey: 'green:aaa', logPath: null })).toBeNull();
    expect(notice({ now, status: pass, lastKey: 'red:a:lint', logPath: null })?.line).toContain('pc-gate GREEN sha=bbbbbbb');
  });
  it('not-run (lost job, exit 93/95) and unreachable are RED lines', () => {
    expect(notice({ now, status: { ...EMPTY_STATUS, sha: 'cccccccc', state: 'not-run', notRunStreak: 2 }, lastKey: null, logPath: null })?.line).toContain('pc-gate RED sha=ccccccc stage=not-run');
  });
  it('unreachable and not-run have separate dedupe keys', () => {
    const a = notice({ now, status: { ...EMPTY_STATUS, sha: 'ccccccc1', state: 'unreachable' }, lastKey: null, logPath: null });
    const b = notice({ now, status: { ...EMPTY_STATUS, sha: 'ccccccc1', state: 'not-run' }, lastKey: null, logPath: null });
    expect(a?.key).toBe('unreachable:ccccccc1');
    expect(b?.key).toBe('not-run:ccccccc1');
  });
  it('every line is a single line', () => {
    const n = notice({ now, status: { ...red, failure: { ...failure, detail: ['a\nb\r\nc'] } }, lastKey: null, logPath: null });
    expect(n?.line).not.toMatch(/[\r\n]/);
  });
  it('heartbeat every HEARTBEAT_MIN in every state, naming the state', () => {
    const ok = { state: 'pass' as const, sha: 'eeeeeee1' };
    expect(heartbeat(now, ok, null)).toContain('pc-gate HEARTBEAT');
    expect(heartbeat(now, ok, now.getTime() - (HEARTBEAT_MIN - 1) * 60_000)).toBeNull();
    expect(heartbeat(now, ok, now.getTime() - (HEARTBEAT_MIN + 1) * 60_000)).not.toBeNull();
    expect(heartbeat(now, { state: 'red', sha: 'eeeeeee1' }, null)).toContain('state=red');
    expect(heartbeat(now, { state: 'not-run', sha: 'eeeeeee1' }, null)).toContain('state=not-run');
  });
  it('file: env override, then HOME/claudetmp, else none', () => {
    expect(notifyFile({ [NOTIFY_FILE_ENV]: '/t/n.log', HOME: '/h' })).toBe('/t/n.log');
    expect(notifyFile({ HOME: '/h' })).toBe('/h/claudetmp/pc-gate-notify.log');
    expect(notifyFile({})).toBeNull();
  });
});

let made: string | null = null;
afterEach(() => { if (made) rmSync(made, { recursive: true, force: true }); made = null; });

describe('emitNotices writes one line per state change', () => {
  it('appends once for a red, not again on the next tick, then GREEN on recovery', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'notify-'));
    made = dir;
    const file = join(dir, 'q.log');
    const d = { env: { [NOTIFY_FILE_ENV]: file }, dir, now: () => now } as unknown as Deps;
    const st = (s: Partial<StoredStatus>): StoredStatus => ({ ...readStored(dir), ...red, ...s });
    emitNotices(d, st({}));
    emitNotices(d, readStored(dir));
    expect(readFileSync(file, 'utf8').trim().split('\n').filter((l) => l.includes('RED'))).toHaveLength(1);
    emitNotices(d, { ...readStored(dir), state: 'pass', sha: 'fffffff1', failed: [], failure: null });
    expect(readFileSync(file, 'utf8')).toContain('pc-gate GREEN sha=fffffff');
    expect(existsSync(file)).toBe(true);
  });
});

describe('SLO breach lines (slo-t3b-gate-side)', () => {
  const f = (stage: string, missed: number, extra = {}) => ({ stage, missed, level: 'breach', cause: 'c', ...extra });
  it('writes one line per stage+count, none for acked or warn, again when the count grows', () => {
    const a = sloBreachLines(now, [f('gate', 2), f('nightly', 2, { acked: true }), f('push', 1, { level: 'warn' })], []);
    expect(a.lines).toEqual(['2026-11-30T12:00:00.000Z pc-gate SLO BREACH gate missed=2 c']);
    expect(sloBreachLines(now, [f('gate', 2)], a.keys).lines).toEqual([]);
    expect(sloBreachLines(now, [f('gate', 3)], a.keys).lines).toHaveLength(1);
  });
  it('emitSloBreaches appends once across ticks', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'slo-'));
    made = dir;
    const file = join(dir, 'q.log');
    writeFileSync(join(dir, 'slo-status.json'), JSON.stringify({ at: 'x', findings: [f('gate', 2)] }));
    const d = { env: { [NOTIFY_FILE_ENV]: file }, dir, now: () => now } as unknown as Deps;
    emitSloBreaches(d);
    emitSloBreaches(d);
    expect(readFileSync(file, 'utf8').trim().split('\n').filter((l) => l.includes('SLO BREACH gate missed=2'))).toHaveLength(1);
  });
  it('emitSloBreaches keeps sloKeys across an unreadable tick', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'slo-'));
    made = dir;
    const file = join(dir, 'q.log');
    const slo = join(dir, 'slo-status.json');
    const breach = JSON.stringify({ at: 'x', findings: [f('gate', 2)] });
    writeFileSync(slo, breach);
    const d = { env: { [NOTIFY_FILE_ENV]: file }, dir, now: () => now } as unknown as Deps;
    emitSloBreaches(d);
    writeFileSync(slo, '{not json');
    emitSloBreaches(d);
    expect(readStored(dir).sloKeys).toEqual(['gate:2']);
    writeFileSync(slo, breach);
    emitSloBreaches(d);
    expect(readFileSync(file, 'utf8').trim().split('\n').filter((l) => l.includes('SLO BREACH gate missed=2'))).toHaveLength(1);
  });
});

describe('unreadable status file', () => {
  it('writes one RED unreadable line per state change, not per tick, and again after recovery', () => {
    made = mkdtempSync(join(process.cwd(), '.scratch', 'pcgn-'));
    const st = join(made, 'pc-gate-status.json');
    const log = join(made, 'n.log');
    const lines = (): string[] => (existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : []);
    writeFileSync(st, '{not json');
    expect(emitUnreadableStatus(st, log, now)).toContain(`pc-gate RED unreadable status ${st}: `);
    expect(emitUnreadableStatus(st, log, now)).toBeNull();
    expect(lines()).toHaveLength(1);
    writeFileSync(st, '{"state":"GREEN"}'); // a status without `state` is a problem since status-problem-accepts-missing-state
    expect(emitUnreadableStatus(st, log, now)).toBeNull();
    writeFileSync(st, '[1');
    expect(emitUnreadableStatus(st, log, now)).not.toBeNull();
    expect(lines()).toHaveLength(2);
    rmSync(st);
    expect(emitUnreadableStatus(st, log, now)).toBeNull();
  });

  it('prints the alert plus the write failure to stderr when the notify file cannot be written', () => {
    made = mkdtempSync(join(process.cwd(), '.scratch', 'pcgn-'));
    const st = join(made, 'pc-gate-status.json');
    const log = join(made, 'n.log');
    mkdirSync(log); // a directory where the file should be: appendFileSync fails with EISDIR
    writeFileSync(st, '{not json');
    const seen: string[] = [];
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation((s: string | Uint8Array) => { seen.push(String(s)); return true; });
    try { expect(emitUnreadableStatus(st, log, now)).toBeNull(); } finally { spy.mockRestore(); }
    expect(seen.join('')).toMatch(/pc-gate RED unreadable status .*\(notify write failed: EISDIR\)/);
  });
});
