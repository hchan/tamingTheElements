import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { readStored, statusFile, tick, status, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS, decide, isUnreachableError, markUnreachable, probeLine, unreachableLine } from '../../tools/ci/pc-gate-logic';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const NOON = new Date(2026, 10, 27, 12, 0);
const pending = { ...EMPTY_STATUS, sha: 'a'.repeat(40), state: 'pending' as const, pendingSince: NOON.getTime() - 90 * 60_000, notRunStreak: 1 };

describe('pc-gate unreachable (pure)', () => {
  it('markUnreachable keeps the streak and verdict, records time and job', () => {
    const u = markUnreachable(pending, NOON, 'job1');
    expect(u.state).toBe('unreachable');
    expect(u.notRunStreak).toBe(1);
    expect(u.pendingSince).toBeNull();
    expect(u.unreachableSince).toBe(NOON.getTime());
    expect(markUnreachable(u, new Date(NOON.getTime() + 60_000), 'job1').unreachableSince).toBe(NOON.getTime());
  });
  it('unreachableLine shows HH:MM and the unknown job', () => {
    expect(unreachableLine(markUnreachable(pending, NOON, 'job1'))).toBe('pc-gate: PC unreachable since 12:00, last job job1 unknown');
    expect(unreachableLine(pending)).toBeNull();
  });
  it('isUnreachableError matches the ssh failure text only', () => {
    expect(isUnreachableError('PC unreachable (ssh failed)')).toBe(true);
    expect(isUnreachableError('no such job')).toBe(false);
  });
  it('probeLine is first-line text only for pending, stale or unreachable', () => {
    expect(probeLine(pending, false, false)).toBe('pc-gate: PC down');
    expect(probeLine(pending, false, true)).toBe('pc-gate: PC up');
    expect(probeLine({ ...EMPTY_STATUS, state: 'pass' }, false, true)).toBeNull();
    expect(probeLine({ ...EMPTY_STATUS, state: 'pass' }, true, undefined)).toBe('pc-gate: PC probe unavailable');
  });
  it('an unreachable record is retried on the same sha', () => {
    const u = markUnreachable({ ...pending, sha: 'b'.repeat(40) }, NOON, null);
    expect(decide({ now: NOON, mainSha: 'b'.repeat(40), status: u, nightly: 'idle', optIn: true }).action).toBe('run');
  });
});

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-unr-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(cancelErr: boolean, lines: string[]): Deps {
  const q: GateQueue = {
    ready: () => Promise.resolve(false),
    submit: () => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)),
    queued: () => Promise.resolve(true),
    poll: () => Promise.resolve(undefined),
    fetch: () => Promise.resolve(),
    cancel: () => (cancelErr ? Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)) : Promise.resolve()),
  };
  return { env: {}, repo: dir, dir, now: () => NOON, mainSha: () => 'a'.repeat(40), prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s) };
}

describe('pc-gate tick with an unreachable PC (fake queue)', () => {
  it('records unreachable, not not-run, and status prints the probe first', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...pending, rawId: 'raw-1', jobId: 'job-1' }));
    const lines: string[] = [];
    await tick(mk(true, lines));
    const s = readStored(dir);
    expect(s.state).toBe('unreachable');
    expect(s.notRunStreak).toBe(1);
    expect(lines.join('')).not.toContain('recorded not-run');
    const out: string[] = [];
    await status(mk(true, out));
    expect(out[0]).toBe('pc-gate: PC down\n');
    expect(out.join('')).toContain('PC unreachable since 12:00, last job job-1 unknown');
  });
  it('a successful cancel still records not-run', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...pending, rawId: 'raw-1', jobId: 'job-1' }));
    await tick(mk(false, []));
    expect(readStored(dir).state).not.toBe('unreachable');
    expect(readStored(dir).notRunStreak).toBeGreaterThan(1);
  });
});
