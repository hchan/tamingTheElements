/** An UNVERIFIED merge (tests/repo gave no verdict in merge:queue) is settled by the PC gate (mq-unverified-goes-to-pc-1224). */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { status, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { decide, EMPTY_STATUS, type DecideInput } from '../../tools/ci/pc-gate-logic';
import { listUnverified, recordUnverified, unverifiedDir } from '../../tools/ci/repo-unverified';
import { scratchRoot } from './helpers/scratch-root';

const at = (h: number, m = 0): Date => new Date(2026, 10, 27, h, m);
const OLD = 'a'.repeat(40);
const MERGE = 'b'.repeat(40);
const HEAD = 'c'.repeat(40);
const OFF_MAIN = 'd'.repeat(40);
/** Linear main: OLD, MERGE, HEAD; OFF_MAIN is related to nothing. */
const isAncestor = (a: string, b: string): boolean => {
  const line = [OLD, MERGE, HEAD];
  return line.includes(a) && line.includes(b) && line.indexOf(a) <= line.indexOf(b);
};

describe('decide with an open unverified merge', () => {
  const passed = { ...EMPTY_STATUS, sha: OLD, state: 'pass' as const, lastSubmitAt: at(12, 5).getTime() };
  const base: DecideInput = { now: at(12, 20), mainSha: HEAD, status: passed, nightly: 'idle', optIn: true };
  it('overrides the once-per-clock-hour limit', () => {
    expect(decide(base)).toMatchObject({ action: 'skip', reason: expect.stringContaining('clock hour') as string });
    expect(decide({ ...base, unverified: true })).toMatchObject({ action: 'run', reason: expect.stringContaining('unverified') as string });
  });
  it('overrides the 30 min gap across a clock hour', () => {
    const i = { ...base, now: at(13, 10), status: { ...passed, lastSubmitAt: at(12, 50).getTime() } };
    expect(decide(i).action).toBe('skip');
    expect(decide({ ...i, unverified: true }).action).toBe('run');
  });
  it('night window, pending nightly, pending job and tested sha still win', () => {
    const u = { ...base, unverified: true };
    expect(decide({ ...u, now: at(23, 0) }).action).toBe('skip');
    expect(decide({ ...u, now: at(3, 0) }).action).toBe('skip');
    expect(decide({ ...u, nightly: 'pending' })).toMatchObject({ action: 'skip', reason: 'nightly run pending' });
    expect(decide({ ...u, status: { ...passed, state: 'pending', pendingSince: at(12, 5).getTime() } }).action).toBe('collect');
    expect(decide({ ...u, mainSha: OLD }).action).toBe('skip');
    expect(decide({ ...u, optIn: false }).action).toBe('skip');
  });
});

describe('pc-gate and the unverified record', () => {
  let dir: string;
  let lines: string[];
  let submits: number;
  beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-unverified-')); lines = []; submits = 0; });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  const stored = (o: Record<string, unknown>): void => {
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: OLD, state: 'pass', lastGreenSha: OLD, lastSubmitAt: at(12, 5).getTime(), failed: [], updatedAt: at(12, 5).toISOString(), ...o }));
  };
  const pending = (sha: string): Record<string, unknown> => ({ sha, state: 'pending', rawId: 'raw1', jobId: 'job1', pendingSince: at(12, 10).getTime() });
  function mk(o: { rc?: number; load1?: number; optIn?: boolean } = {}): Deps {
    const q: GateQueue = {
      ready: () => Promise.resolve(true),
      submit: () => { submits += 1; return Promise.resolve('raw-new'); },
      poll: (id) => Promise.resolve(id === 'raw1' ? o.rc : undefined),
      fetch: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
    };
    return {
      env: {}, repo: dir, dir, worktreesDir: join(dir, 'worktrees'), now: () => at(12, 20), mainSha: () => HEAD, isAncestor,
      prepare: () => undefined, queue: q, optIn: () => o.optIn ?? true, newId: () => 'id1', out: (s) => lines.push(s),
      load1: () => o.load1 ?? 1,
    };
  }
  const open = (): string[] => listUnverified(dir);
  const record = (sha = MERGE): void => { recordUnverified(dir, sha, `${sha.slice(0, 7)} Merge thing`, at(12, 8)); };

  it('no record: the hourly limit holds', async () => {
    stored({});
    await tick(mk());
    expect(submits).toBe(0);
    expect(lines.join('')).toContain('clock hour');
  });
  it('an open record submits inside the same clock hour, once', async () => {
    stored({});
    record();
    await tick(mk());
    expect(submits).toBe(1);
    await tick(mk());
    expect(submits).toBe(1);
    expect(open()).toEqual([MERGE]);
  });
  it('a merge that is not on main does not override the limit', async () => {
    stored({});
    record(OFF_MAIN);
    await tick(mk());
    expect(submits).toBe(0);
    expect(open()).toEqual([OFF_MAIN]);
  });
  it('collect-only under load still wins', async () => {
    stored({});
    record();
    await tick(mk({ load1: 28 }));
    expect(submits).toBe(0);
    expect(lines.join('')).toContain('not run under load');
  });
  it('without pc-gate.on the tick is a no-op and keeps the record', async () => {
    stored({});
    record();
    await tick(mk({ optIn: false }));
    expect(submits).toBe(0);
    expect(open()).toEqual([MERGE]);
  });
  it.each([['the merge itself', MERGE], ['a later commit', HEAD]])('a pass on %s clears the record', async (_n, sha) => {
    stored(pending(sha));
    record();
    await tick(mk({ rc: 0 }));
    expect(open()).toEqual([]);
  });
  it('a pass already stored (record written after it) clears the record without a submit', async () => {
    stored({ sha: MERGE, lastGreenSha: MERGE });
    record();
    await tick(mk());
    expect(open()).toEqual([]);
    expect(submits).toBe(0);
  });
  it('a red gate does not clear it', async () => {
    stored(pending(HEAD));
    record();
    await tick(mk({ rc: 1 }));
    expect(open()).toEqual([MERGE]);
  });
  it('a pass on an older sha does not clear it, and the next gate is submitted at once', async () => {
    stored(pending(OLD));
    record();
    await tick(mk({ rc: 0 }));
    expect(open()).toEqual([MERGE]);
    expect(submits).toBe(1);
  });
  it('status prints one line while a record is open and none after', async () => {
    stored({});
    await status(mk());
    expect(lines.join('')).not.toContain('UNVERIFIED');
    record();
    record(OFF_MAIN);
    lines = [];
    await status(mk());
    const line = lines.filter((l) => l.includes('UNVERIFIED'));
    expect(line).toHaveLength(1);
    expect(line[0]).toMatch(/^pc-gate: UNVERIFIED repo tests .*2 merge\(s\).*bbbbbbb.*ddddddd/);
    expect(line[0]).toContain('not on main: ddddddd');
    expect(line[0]?.trimEnd().split('\n')).toHaveLength(1);
    stored({ sha: HEAD, lastGreenSha: HEAD });
    rmSync(join(unverifiedDir(dir), OFF_MAIN));
    lines = [];
    await status(mk());
    expect(lines.join('')).not.toContain('UNVERIFIED');
    expect(existsSync(join(unverifiedDir(dir), MERGE))).toBe(true); // status is read-only; the next tick deletes it
  });
});
