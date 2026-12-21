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
