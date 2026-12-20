import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appendRow, collectBuilderGates, markQueued, readRows, withLock, firstFailingTest, ledgerFile, SUBMITTED_RE, MISSING_AFTER_MS, type CollectDeps } from '../../tools/ci/builder-gate-ledger';
import { tick, type Runner } from '../../tools/ci/coord-tick';

type State = 'queued' | 'running' | 'final' | 'missing';

const failMq = new Set<string>();
function setup(jobs: Record<string, { state: State; rc?: number; log?: string }>): { deps: CollectDeps; out: string[]; mq: string[]; dir: string } {
  const root = join(process.cwd(), '.scratch');
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, 'bgl-'));
  const out: string[] = [];
  const mq: string[] = [];
  const deps: CollectDeps = {
    dir,
    queue: { state: (id) => Promise.resolve(jobs[id]?.state ?? 'missing'), poll: (id) => Promise.resolve(jobs[id]?.rc) },
    log: (id) => Promise.resolve(jobs[id]?.log ?? ''),
    mqAdd: (b, s) => { mq.push(`${b}|${s}`); return { ok: !failMq.has(b), line: `mq-add: queued ${b}` }; },
    out: (l) => out.push(l),
  };
  return { deps, out, mq, dir };
}

describe('builder gate ledger', () => {
  it('a finished red job prints FAIL with the first failing test, once', async () => {
    const { deps, out, mq, dir } = setup({ j1: { state: 'final', rc: 1, log: 'noise\n FAIL  tests/repo/a.test.ts > does a thing\n FAIL  tests/repo/b.test.ts > other\n' } });
    appendRow(dir, { jobId: 'j1', branch: 'b1', sha: 'abc' });
    await collectBuilderGates(deps);
    expect(out).toEqual(['FAIL b1 tests/repo/a.test.ts > does a thing']);
    expect(mq).toEqual([]);
    await collectBuilderGates(deps);
    expect(out).toHaveLength(1);
  });

  it('a finished green job prints PASS and runs mq-add with branch and subject; without a subject it does not', async () => {
    const { deps, out, mq, dir } = setup({ j2: { state: 'final', rc: 0 }, j3: { state: 'final', rc: 0 } });
    appendRow(dir, { jobId: 'j2', branch: 'b2', sha: 'abc', subject: 'Merge x (wp-2)' });
    appendRow(dir, { jobId: 'j3', branch: 'b3', sha: 'def' });
    await collectBuilderGates(deps);
    expect(out).toEqual(['PASS b2', 'mq-add: queued b2', 'PASS b3']);
    expect(mq).toEqual(['b2|Merge x (wp-2)']);
    await collectBuilderGates(deps);
    expect(out).toHaveLength(3);
  });

  it('an unfinished or unknown job is left alone and stays in the ledger uncollected', async () => {
    const { deps, out, dir } = setup({ j4: { state: 'queued' }, j5: { state: 'running' } });
    appendRow(dir, { jobId: 'j4', branch: 'b4', sha: 'a' });
    appendRow(dir, { jobId: 'j5', branch: 'b5', sha: 'b' });
    appendRow(dir, { jobId: 'j6', branch: 'b6', sha: 'c' });
    await collectBuilderGates(deps);
    expect(out).toEqual([]);
    const rows = readFileSync(ledgerFile(dir), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { collected?: boolean });
    expect(rows).toHaveLength(3);
    expect(rows.some((r) => r.collected)).toBe(false);
  });

  it('a failed mq-add leaves the row for a retry, prints PASS once, and succeeds on the next collect', async () => {
    const { deps, out, mq, dir } = setup({ j8: { state: 'final', rc: 0 } });
    appendRow(dir, { jobId: 'j8', branch: 'b8', sha: 'a', subject: 'Merge y (wp-8)' });
    failMq.add('b8');
    await collectBuilderGates(deps);
    failMq.delete('b8');
    expect(readRows(dir)[0]?.collected).toBeFalsy();
    await collectBuilderGates(deps);
    expect(mq).toEqual(['b8|Merge y (wp-8)', 'b8|Merge y (wp-8)']);
    expect(out.filter((l) => l === 'PASS b8')).toHaveLength(1);
    expect(readRows(dir)[0]?.collected).toBe(true);
    await collectBuilderGates(deps);
    expect(mq).toHaveLength(2);
  });

  it('a row the wrapper already queued is not mq-added again', async () => {
    const { deps, out, mq, dir } = setup({ j9: { state: 'final', rc: 0 } });
    appendRow(dir, { jobId: 'j9', branch: 'b9', sha: 'abc', subject: 'Merge z (wp-9)' });
    markQueued(dir, 'b9', 'abc');
    await collectBuilderGates(deps);
    expect(mq).toEqual([]);
    expect(out).toEqual([]);
  });

  it('an append made while collect is running survives', async () => {
    const { deps, dir } = setup({ ja: { state: 'final', rc: 0 } });
    appendRow(dir, { jobId: 'ja', branch: 'ba', sha: 'a' });
    const state = deps.queue.state;
    deps.queue.state = async (id) => { appendRow(dir, { jobId: 'jnew', branch: 'bnew', sha: 'n' }); return state?.(id) ?? 'missing'; };
    await collectBuilderGates(deps);
    const rows = readRows(dir);
    expect(rows.map((r) => r.jobId).sort()).toEqual(['ja', 'jnew']);
    expect(rows.find((r) => r.jobId === 'ja')?.collected).toBe(true);
  });

  it('a stale lock is broken; a fresh lock is waited on until the timeout', () => {
    const { dir } = setup({});
    mkdirSync(`${ledgerFile(dir)}.lock`);
    expect(() => withLock(dir, () => 1, 600_000, 100)).toThrow(/lock timeout/);
    expect(withLock(dir, () => 2, -1, 100)).toBe(2);
  });

  it('a red job whose log is unreadable still prints FAIL with the job id', async () => {
    const { deps, out, dir } = setup({ j7: { state: 'final', rc: 1 } });
    appendRow(dir, { jobId: 'j7', branch: 'b7', sha: 'a' });
    deps.log = () => Promise.reject(new Error('gone'));
    await collectBuilderGates(deps);
    expect(out[0]).toMatch(/^FAIL b7 \(exit 1, job j7/);
  });

  it('parses the job id from the check:builder submit line and the first failure from tsc output', () => {
    expect(SUBMITTED_RE.exec('gate: submitted unit-123 for abc1234 (gate:commit of committed HEAD)\n')?.[1]).toBe('unit-123');
    expect(firstFailingTest('tools/x.ts(3,4): error TS2322: bad')).toBe('tools/x.ts(3,4): error TS2322: bad');
  });

  it('coord:tick prints each collector line as a BUILDER-GATE line', () => {
    const run: Runner = () => ({ code: 0, out: 'ok\n' });
    const lines = tick({ run, load1: () => 1, mergesSinceLastTick: () => 0, builderGates: () => 'PASS b1\nFAIL b2 t > x\n' });
    expect(lines).toContain('BUILDER-GATE PASS b1');
    expect(lines).toContain('BUILDER-GATE FAIL b2 t > x');
  });

  it('resolves a row in the namespace it was submitted from (owner), not the collector\'s own', async () => {
    const { deps, out, dir } = setup({});
    const seen: (string | undefined)[] = [];
    deps.queueFor = (owner) => {
      seen.push(owner);
      return { state: () => Promise.resolve(owner === 'agent-x-1' ? 'final' : 'missing'), poll: () => Promise.resolve(1) };
    };
    appendRow(dir, { jobId: 'jw', branch: 'worktree-agent-x', sha: 'a', owner: 'agent-x-1' });
    await collectBuilderGates(deps);
    expect(seen).toContain('agent-x-1');
    expect(out).toEqual([expect.stringMatching(/^FAIL worktree-agent-x \(exit 1, job jw/)]);
  });

  it('an old row without an owner derives it from the worktree branch name', async () => {
    const { deps, dir } = setup({});
    const seen: (string | undefined)[] = [];
    deps.queueFor = (owner) => { seen.push(owner); return { state: () => Promise.resolve('final'), poll: () => Promise.resolve(0) }; };
    deps.ownerFromBranch = (b) => `own-${b}`;
    appendRow(dir, { jobId: 'jo', branch: 'worktree-agent-y', sha: 'a' });
    await collectBuilderGates(deps);
    expect(seen).toEqual(['own-worktree-agent-y']);
  });

  it('a cancelled or lost job reports once and is collected', async () => {
    const { deps, out, dir } = setup({ jc: { state: 'final' }, jl: { state: 'final' } });
    const raw: Record<string, string> = { jc: 'cancelled', jl: 'lost' };
    deps.queue.rawState = (id) => Promise.resolve(raw[id]);
    appendRow(dir, { jobId: 'jc', branch: 'bc', sha: 'a' });
    appendRow(dir, { jobId: 'jl', branch: 'bl', sha: 'a' });
    await collectBuilderGates(deps);
    await collectBuilderGates(deps);
    expect(out).toEqual(['CANCELLED bc jc', 'LOST bl jl']);
    expect(readRows(dir).every((r) => r.collected)).toBe(true);
  });

  it('a row still missing after 3 h reports MISSING once; a young missing row waits', async () => {
    const { deps, out, dir } = setup({});
    let now = 1_000_000_000;
    deps.now = () => now;
    appendRow(dir, { jobId: 'jm', branch: 'bm', sha: 'a', submittedAt: now });
    await collectBuilderGates(deps);
    expect(out).toEqual([]);
    now += MISSING_AFTER_MS + 1;
    await collectBuilderGates(deps);
    await collectBuilderGates(deps);
    expect(out).toEqual(['MISSING bm jm (resubmit)']);
    expect(readRows(dir)[0]?.collected).toBe(true);
  });

  it('an old missing row with no timestamp is aged from its first sighting', async () => {
    const { deps, out, dir } = setup({});
    let now = 5_000_000_000;
    deps.now = () => now;
    appendRow(dir, { jobId: 'jq', branch: 'bq', sha: 'a' });
    await collectBuilderGates(deps);
    expect(out).toEqual([]);
    now += MISSING_AFTER_MS + 1;
    await collectBuilderGates(deps);
    await collectBuilderGates(deps);
    expect(out).toEqual(['MISSING bq jq (resubmit)']);
  });
});
