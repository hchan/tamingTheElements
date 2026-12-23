import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { appendRow } from '../../tools/ci/builder-gate-ledger';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { ORPHAN_AGE_MIN, orphanReason } from '../../tools/ci/pc-gate-orphan';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-tick-builders-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const states: Record<string, string> = { jobRun: 'running', jobBad: 'failed', jobMain: 'running' };

it('tick lists one line per uncollected builder-worktree job and skips main jobs', async () => {
  appendRow(dir, { jobId: 'jobRun', branch: 'worktree-agent-aaa', sha: 's1', submittedAt: NOW - 5 * 60_000 });
  appendRow(dir, { jobId: 'jobBad', branch: 'worktree-agent-bbb', sha: 's2', submittedAt: NOW - 20 * 60_000 });
  appendRow(dir, { jobId: 'jobMain', branch: 'main', sha: 's3', submittedAt: NOW - 1 * 60_000 });
  const q: GateQueue = {
    ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(), rawState: (id) => Promise.resolve(states[id]),
  };
  let text = '';
  const d: Deps = { env: {}, repo: dir, dir, now: () => new Date(NOW), mainSha: () => 'm1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => { text += s; } };
  await tick(d);
  const rows = text.split('\n').filter((l) => l.includes('builder job'));
  expect(rows).toEqual([
    'pc-gate: builder job worktree-agent-aaa jobRun running (5 min old)',
    'pc-gate: builder job worktree-agent-bbb jobBad failed (20 min old)',
  ]);
});

it('prints a builder job whose waiter pid is gone as orphaned once, then stops listing it; live and pid-less rows stay', async () => {
  appendRow(dir, { jobId: 'jobDead', branch: 'worktree-agent-dead', sha: 's1', submittedAt: NOW - 23 * 60_000, waiterPid: 111 });
  appendRow(dir, { jobId: 'jobLive', branch: 'worktree-agent-live', sha: 's2', submittedAt: NOW - 5 * 60_000, waiterPid: 222 });
  appendRow(dir, { jobId: 'jobNoPid', branch: 'worktree-agent-old', sha: 's3', submittedAt: NOW - 9 * 60_000 });
  const q: GateQueue = {
    ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(), rawState: () => Promise.resolve('running'),
  };
  const run = async (): Promise<string[]> => {
    let text = '';
    const d: Deps = { env: {}, repo: dir, dir, now: () => new Date(NOW), mainSha: () => 'm1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', pidAlive: (p) => p !== 111, out: (s) => { text += s; } };
    await tick(d);
    return text.split('\n').filter((l) => l.includes('builder job'));
  };
  const first = await run();
  expect(first).toHaveLength(3);
  expect(first[0]).toContain('worktree-agent-dead jobDead orphaned');
  expect(first[1]).toBe('pc-gate: builder job worktree-agent-live jobLive running (5 min old)');
  expect(first[2]).toBe('pc-gate: builder job worktree-agent-old jobNoPid running (9 min old)');
  const second = await run();
  expect(second.some((l) => l.includes('jobDead'))).toBe(false);
  expect(second).toHaveLength(2);
});

it('marks a pid-less builder job orphaned once it is unknown and older than the cutoff; younger or known-state rows stay', async () => {
  appendRow(dir, { jobId: 'jobAncient', branch: 'worktree-agent-ancient', sha: 's1', submittedAt: NOW - (ORPHAN_AGE_MIN + 5) * 60_000 });
  appendRow(dir, { jobId: 'jobAncientRun', branch: 'worktree-agent-ancientrun', sha: 's2', submittedAt: NOW - (ORPHAN_AGE_MIN + 5) * 60_000 });
  appendRow(dir, { jobId: 'jobYoung', branch: 'worktree-agent-young', sha: 's3', submittedAt: NOW - 10 * 60_000 });
  const q: GateQueue = {
    ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(), rawState: (id) => Promise.resolve(id === 'jobAncientRun' ? 'running' : undefined),
  };
  const run = async (): Promise<string[]> => {
    let text = '';
    const d: Deps = { env: {}, repo: dir, dir, now: () => new Date(NOW), mainSha: () => 'm1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', pidAlive: () => true, out: (s) => { text += s; } };
    await tick(d);
    return text.split('\n').filter((l) => l.includes('builder job'));
  };
  const first = await run();
  expect(first.find((l) => l.includes('jobAncient '))).toContain('orphaned');
  expect(first.find((l) => l.includes('jobAncientRun'))).toContain('running');
  expect(first.find((l) => l.includes('jobYoung'))).toContain('unknown (10 min old)');
  const second = await run();
  expect(second.some((l) => l.includes('jobAncient '))).toBe(false);
  expect(second).toHaveLength(2);
});

it('derives the age from the job id when submittedAt is missing: 3 days old is orphaned, 10 minutes old is not, an unparsable id stays unknown age', async () => {
  appendRow(dir, { jobId: 'raw-20261217-120000-unit-aaaaaa', branch: 'worktree-agent-old3d', sha: 's1' });
  appendRow(dir, { jobId: 'raw-20261220-115000-unit-bbbbbb', branch: 'worktree-agent-new10', sha: 's2' });
  appendRow(dir, { jobId: 'weird-id', branch: 'worktree-agent-weird', sha: 's3' });
  const q: GateQueue = {
    ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(), rawState: () => Promise.resolve(undefined),
  };
  let text = '';
  const d: Deps = { env: {}, repo: dir, dir, now: () => new Date(NOW), mainSha: () => 'm1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', pidAlive: () => true, out: (s) => { text += s; } };
  await tick(d);
  const rows = text.split('\n').filter((l) => l.includes('builder job'));
  expect(rows).toHaveLength(3);
  expect(rows[0]).toContain('worktree-agent-old3d raw-20261217-120000-unit-aaaaaa orphaned');
  expect(rows[1]).toBe('pc-gate: builder job worktree-agent-new10 raw-20261220-115000-unit-bbbbbb unknown (10 min old)');
  expect(rows[2]).toBe('pc-gate: builder job worktree-agent-weird weird-id unknown (unknown age)');
});

it('orphanReason is a pure decision over injected pid-alive and age', () => {
  const alive = (p: number): boolean => p === 2;
  expect(orphanReason({ waiterPid: 1 }, 'unknown', 0, alive)).toBe('waiter');
  expect(orphanReason({ waiterPid: 2 }, 'unknown', 99999, alive)).toBeNull();
  expect(orphanReason({}, 'unknown', ORPHAN_AGE_MIN, alive)).toBe('age');
  expect(orphanReason({}, 'unknown', ORPHAN_AGE_MIN - 1, alive)).toBeNull();
  expect(orphanReason({}, 'running', ORPHAN_AGE_MIN + 1, alive)).toBeNull();
});
