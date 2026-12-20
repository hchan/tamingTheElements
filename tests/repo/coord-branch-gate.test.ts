import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { branchGateLine, branchGateLines, readNewestJob, resultOf } from '../../tools/ci/coord-branch-gate';

const SCRATCH = join(import.meta.dirname, '../../.scratch');
mkdirSync(SCRATCH, { recursive: true });
const dirs: string[] = [];
afterEach(() => { while (dirs.length) rmSync(dirs.pop() as string, { recursive: true, force: true }); });

function tree(jobs: Record<string, object | null>): string {
  const root = mkdtempSync(join(SCRATCH, 'bg-'));
  dirs.push(root);
  for (const [id, status] of Object.entries(jobs)) {
    mkdirSync(join(root, '.scratch', 'gate-pc', id), { recursive: true });
    if (status) {
      mkdirSync(join(root, '.scratch', 'gate-pc', `raw-${id}`, 'out'), { recursive: true });
      writeFileSync(join(root, '.scratch', 'gate-pc', `raw-${id}`, 'out', 'status.json'), JSON.stringify(status));
    }
  }
  return root;
}

describe('coord-branch-gate', () => {
  it('pending: newest job has no status yet', () => {
    const j = readNewestJob(tree({ '20261217-080000-unit-a': { state: 'done', rc: 0, sha: 'aaa' }, '20261217-090000-unit-b': null }));
    expect(j).toEqual({ id: '20261217-090000-unit-b' });
    expect(branchGateLine('b1', 'tip', j)).toBe('b1 | 20261217-090000-unit-b | sha unknown | pending');
  });
  it('green and current', () => {
    const j = readNewestJob(tree({ '20261217-080000-unit-a': { state: 'done', rc: 0, sha: 'tip' } }));
    expect(branchGateLine('b2', 'tip', j)).toBe('b2 | 20261217-080000-unit-a | current | green');
  });
  it('stale sha, red and rc=124', () => {
    expect(branchGateLine('b3', 'tip', { id: 'x', sha: 'old', state: 'done', rc: 1 })).toBe('b3 | x | stale | red');
    expect(resultOf({ id: 'x', state: 'done', rc: 124 })).toBe('rc=124');
  });
  it('lists only agent worktrees ahead of main, one line each', () => {
    const io = { ahead: (p: string) => (p.endsWith('agent-a') ? 2 : 0), tip: () => 't', newestJob: () => undefined };
    const lines = branchGateLines([{ path: '/w/agent-a', branch: 'ba' }, { path: '/w/agent-b', branch: 'bb' }, { path: '/w/other', branch: 'bc' }], io);
    expect(lines).toEqual(['ba | no gate job']);
  });
});
