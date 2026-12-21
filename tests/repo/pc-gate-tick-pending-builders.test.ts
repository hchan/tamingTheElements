import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { appendRow } from '../../tools/ci/builder-gate-ledger';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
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
