import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PcGateNote } from '../../tools/ci/nightly-pc-gate';
import {
  GATE_TAIL_LINES, appendPushRun, describePush, earlyExitStatus, gateRedNote, needsEarlyReason, pendingBlocker, pushReason,
  pushStatusPath, readPushStatus, type PushStatus,
} from '../../tools/ci/nightly-push-status';

const SCRATCH = join(process.cwd(), '.scratch', 'nightly-push-status-test');
const st = (over: Partial<PushStatus> = {}): PushStatus => ({ schema: 1, verdict: 'green', sha: 'abcdef1234567890', pushed: true, blockers: [], finishedAt: '2026-12-12T02:00:00Z', ...over });
const pcNote = (over: Partial<PcGateNote> = {}): PcGateNote => ({ label: 'agree-green', view: 'pc-green', shaMatch: 'exact', state: 'pass', pcSha: '1234567', failing: [], freeze: { on: false, reason: '', stale: false }, ageMin: 5, ...over });

let dir: string;
beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'd-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('gateRedNote', () => {
  const never = (): boolean => false;
  it('is undefined without a pc status, when not red, or without a sha', () => {
    expect(gateRedNote(undefined, 'T', never)).toBeUndefined();
    expect(gateRedNote({ state: 'pass', sha: 'aaaaaaaa' }, 'T', never)).toBeUndefined();
    expect(gateRedNote({ state: 'red', sha: null }, 'T', never)).toBeUndefined();
    expect(gateRedNote({ state: 'red', sha: '' }, 'T', never)).toBeUndefined();
    expect(gateRedNote({ state: 'red' }, 'T', never)).toBeUndefined();
  });
  it('notes a flaky red as not blocking, even in range', () => {
    expect(gateRedNote({ state: 'red', sha: 'abcdef123456', redClass: { verdict: 'flaky' } }, 'abcdef123456', never)).toBe('PC gate red class flaky, frozen at abcdef1: not blocking');
  });
  it('is undefined for a non-flaky red at the tested sha', () => {
    expect(gateRedNote({ state: 'red', sha: 'abcdef123456', redClass: { verdict: 'real' } }, 'abcdef123456', never)).toBeUndefined();
  });
  it('is undefined for a red ancestor of tested that origin/main does not contain', () => {
    const anc = (a: string, b: string): boolean => a === 'redsha00' && b === 'tested00';
    expect(gateRedNote({ state: 'red', sha: 'redsha00' }, 'tested00', anc)).toBeUndefined();
  });
  it('notes a red already on origin/main as out of range, class unclassed by default', () => {
    const anc = (a: string, b: string): boolean => b === 'origin/main' || (a === 'redsha00' && b === 'tested00');
    expect(gateRedNote({ state: 'red', sha: 'redsha00', redClass: null }, 'tested00', anc)).toBe('PC gate red class unclassed, frozen at redsha0, out of push range: not blocking');
  });
  it('notes a red that is not an ancestor of tested as out of range', () => {
    expect(gateRedNote({ state: 'red', sha: 'other000', redClass: {} }, 'tested00', never)).toBe('PC gate red class unclassed, frozen at other00, out of push range: not blocking');
  });
  it('treats an empty tested sha as out of range', () => {
    expect(gateRedNote({ state: 'red', sha: 'other000' }, '', never)).toContain('out of push range');
  });
  it('treats an exact match to a sha already on origin/main as out of range', () => {
    const onMain = (_a: string, b: string): boolean => b === 'origin/main';
    expect(gateRedNote({ state: 'red', sha: 'same0000' }, 'same0000', onMain)).toContain('out of push range');
  });
});

describe('pushReason', () => {
  it('is "pushed" when pushed, ignoring blockers', () => { expect(pushReason(true, ['x'])).toBe('pushed'); });
  it('joins blockers, flattens whitespace and trims', () => { expect(pushReason(false, ['a\n  b', ' c '])).toBe('a b; c'); });
  it('falls back when there are no blockers or only blanks', () => {
    expect(pushReason(false, [])).toBe('no reason recorded');
    expect(pushReason(false, ['  \n '])).toBe('no reason recorded');
  });
  it('caps at 300 characters', () => { expect(pushReason(false, ['x'.repeat(500)])).toHaveLength(300); });
});

describe('needsEarlyReason', () => {
  it('is true with no previous status', () => { expect(needsEarlyReason(undefined, '2026-12-12T00:00:00Z')).toBe(true); });
  it('is true when the previous status finished before the cutoff', () => { expect(needsEarlyReason(st({ finishedAt: '2026-12-11T23:00:00Z' }), '2026-12-12T00:00:00Z')).toBe(true); });
  it('is false when finished at or after the cutoff', () => {
    expect(needsEarlyReason(st({ finishedAt: '2026-12-12T00:00:00Z' }), '2026-12-12T00:00:00Z')).toBe(false);
    expect(needsEarlyReason(st({ finishedAt: '2026-12-12T01:00:00Z' }), '2026-12-12T00:00:00Z')).toBe(false);
  });
});

describe('earlyExitStatus', () => {
  it('builds a not-run, unpushed status with the reason as its only blocker', () => {
    expect(earlyExitStatus('abc', 'no run\nfound', '2026-12-12T02:00:00Z')).toEqual({
      schema: 1, verdict: 'not-run', sha: 'abc', pushed: false, blockers: ['no run found'], untestedLocal: 0, finishedAt: '2026-12-12T02:00:00Z', reason: 'no run found',
    });
  });
  it('uses the fallback for an empty reason', () => { expect(earlyExitStatus('abc', '', 'T').reason).toBe('no reason recorded'); });
  it('carries the pc gate note only when given', () => {
    const n = pcNote();
    expect(earlyExitStatus('abc', 'r', 'T', n).pcGate).toBe(n);
    expect('pcGate' in earlyExitStatus('abc', 'r', 'T')).toBe(false);
  });
});

describe('pendingBlocker', () => {
  it('is undefined for no status or a non-pending state', () => {
    expect(pendingBlocker(undefined)).toBeUndefined();
    expect(pendingBlocker({ state: 'done', rawId: '7', reason: 'x' })).toBeUndefined();
  });
  it('names the job and reason when pending', () => { expect(pendingBlocker({ state: 'pending', rawId: '42', reason: 'still running at 02:00' })).toBe('full run 42 still executing: still running at 02:00'); });
});

describe('constants and paths', () => {
  it('exposes the gate tail size and status file path', () => {
    expect(GATE_TAIL_LINES).toBe(40);
    expect(pushStatusPath('/x/y')).toBe(join('/x/y', 'nightly-push-status.json'));
  });
});

describe('describePush', () => {
  it('is empty without a status', () => { expect(describePush(undefined)).toEqual([]); });
  it('describes a plain push', () => {
    expect(describePush(st())).toEqual(['nightly clean push (2026-12-12T02:00:00Z): green run at abcdef1: pushed main to origin/main (tested commit)']);
  });
  it('lists untested local commits and the pc note on a push', () => {
    const out = describePush(st({ untestedLocal: 3, pcGate: pcNote() }));
    expect(out[1]).toBe('  - 3 untested commit(s) on main stayed local');
    expect(out[2]).toContain('pc gate note: agree-green');
    expect(out).toHaveLength(3);
  });
  it('names the pushed sha, not the older e2e sha, when the tip went out (2026-12-24: 85 pushed commits were reported as "stayed local")', () => {
    const out = describePush(st({ pushedSha: '939126c'.padEnd(40, '0'), untestedLocal: 85 }));
    expect(out).toEqual([
      'nightly clean push (2026-12-12T02:00:00Z): green run at abcdef1: pushed 939126c to origin/main (passed gate:commit; the e2e run is older)',
      '  - 85 commit(s) in this push have no full e2e run',
    ]);
  });
  it('omits the untested line when the count is zero', () => { expect(describePush(st({ untestedLocal: 0 }))).toHaveLength(1); });
  it('describes a blocked night with blockers, gate tail, untested count and pc note in order', () => {
    const out = describePush(st({ pushed: false, verdict: 'new-red', blockers: ['b1', 'b2'], gateTail: ['l1', 'l2'], untestedLocal: 1, pcGate: pcNote() }));
    expect(out).toEqual([
      'nightly clean push (2026-12-12T02:00:00Z): new-red run at abcdef1: not pushed',
      '  - b1', '  - b2',
      '  gate:commit failed on the tested commit; last 2 output lines:', '    | l1', '    | l2',
      '  - 1 untested commit(s) on main stayed local',
      expect.stringContaining('pc gate note:'),
    ]);
  });
  it('omits the tail for an empty gateTail', () => { expect(describePush(st({ pushed: false, blockers: ['b'], gateTail: [] }))).toEqual([expect.stringContaining('not pushed'), '  - b']); });
  it('prints the push source with and without a fallback, for pushed and blocked', () => {
    const rs = { mode: 'ledger' as const, diff: ['push source: a', 'push source: b'] };
    expect(describePush(st({ readSource: rs }))).toEqual([expect.any(String), '  push source: mode ledger', '  push source: a', '  push source: b']);
    const fb = describePush(st({ pushed: false, blockers: ['b'], readSource: { ...rs, fallback: 'ledger missing' } }));
    expect(fb).toContain('  push source: mode ledger (ledger missing)');
  });
});

describe('readPushStatus', () => {
  it('is undefined when the file is missing', () => { expect(readPushStatus(dir)).toBeUndefined(); });
  it('is undefined when the dir does not exist', () => { expect(readPushStatus(join(dir, 'nope'))).toBeUndefined(); });
  it('is undefined for corrupt JSON', () => {
    writeFileSync(pushStatusPath(dir), '{not json');
    expect(readPushStatus(dir)).toBeUndefined();
  });
  it('is undefined for a wrong schema', () => {
    writeFileSync(pushStatusPath(dir), JSON.stringify({ ...st(), schema: 2 }));
    expect(readPushStatus(dir)).toBeUndefined();
  });
  it('is undefined for JSON null (no throw)', () => {
    writeFileSync(pushStatusPath(dir), 'null');
    expect(readPushStatus(dir)).toBeUndefined();
  });
  it('round-trips a valid status', () => {
    const s = st({ pushed: false, blockers: ['x'], slot: '05' });
    writeFileSync(pushStatusPath(dir), JSON.stringify(s));
    expect(readPushStatus(dir)).toEqual(s);
  });
});

describe('appendPushRun', () => {
  const rows = (): Record<string, unknown>[] => readFileSync(join(dir, 'runs.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);
  it('appends one push row keyed by the pushed sha and slot', () => {
    vi.stubEnv('TTE_PLATFORM', 'darwin');
    appendPushRun(dir, st({ sha: 'aaaaaaaaaaaaaaaa', pushedSha: 'bbbbbbbbbbbbbbbbcccc', slot: '23', reason: 'pushed', blockers: ['x'] }));
    expect(rows()).toEqual([expect.objectContaining({
      kind: 'push', event: 'end', machine: 'mac', runId: 'push-bbbbbbbbbbbb-2026-12-12T02:00:00Z-23', sha: 'bbbbbbbbbbbbbbbbcccc',
      startedAt: '2026-12-12T02:00:00Z', endedAt: '2026-12-12T02:00:00Z', verdict: 'green', code: 0, pushed: true, blockers: ['x'], reason: 'pushed', logRef: 'nightly-push-status.json', slot: '23',
    })]);
  });
  it('falls back to sha, an empty reason and no slot suffix', () => {
    vi.stubEnv('TTE_PLATFORM', 'darwin');
    appendPushRun(dir, st({ sha: 'aaaaaaaaaaaaaaaa' }));
    const r = rows()[0] ?? {};
    expect(r['runId']).toBe('push-aaaaaaaaaaaa-2026-12-12T02:00:00Z');
    expect(r['sha']).toBe('aaaaaaaaaaaaaaaa');
    expect(r['reason']).toBe('');
    expect('slot' in r).toBe(false);
  });
  it('never throws off macOS and writes one stderr line', () => {
    vi.stubEnv('TTE_PLATFORM', 'linux');
    const w = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(() => { appendPushRun(dir, st()); }).not.toThrow();
    expect(w).toHaveBeenCalledWith(expect.stringContaining('run-ledger: append failed (push push-abcdef123456'));
  });
});
