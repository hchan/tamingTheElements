import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { liveWorktrees, readOwners } from '../../tools/ci/pool-live';

const WT = '/r/.claude/worktrees/agent-a1';
let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });

describe('pool-live: a worktree with a live cpu-slot process counts as a live builder', () => {
  it('counts a live waiter or holder pid, also from a subdirectory', () => {
    expect(liveWorktrees([{ pid: 11, cwd: WT }], (p) => p === 11)).toEqual([WT]);
    expect(liveWorktrees([{ pid: 11, cwd: `${WT}/.scratch/ftm/t1` }], () => true)).toEqual([WT]);
  });
  it('ignores a dead pid and a cwd outside a builder worktree', () => {
    expect(liveWorktrees([{ pid: 12, cwd: WT }], () => false)).toEqual([]);
    expect(liveWorktrees([{ pid: 13, cwd: '/r' }], () => true)).toEqual([]);
  });
  it('lists each worktree once', () => {
    expect(liveWorktrees([{ pid: 1, cwd: WT }, { pid: 2, cwd: `${WT}/x` }], () => true)).toEqual([WT]);
  });
  it('reads owner.json of cpu-slot and cpu-wait lock dirs', () => {
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'pool-live-'));
    for (const n of ['cpu-slot-1.lock', 'cpu-wait-99.lock', 'fast-run-x.lock']) {
      mkdirSync(join(dir, n));
      writeFileSync(join(dir, n, 'owner.json'), JSON.stringify({ pid: 5, cwd: WT }));
    }
    expect(readOwners(dir)).toHaveLength(2);
  });
});
