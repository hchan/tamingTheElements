import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { collectAgentBranches } from '../../tools/ci/coord-tick-branches';

/** Runs git; stderr is captured and must stay empty. */
const g = (cwd: string, ...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
  expect(r.stderr, `git ${a.join(' ')}`).toBe('');
  expect(r.status, `git ${a.join(' ')}`).toBe(0);
  return r.stdout.trim();
};

const commit = (dir: string, file: string) => {
  writeFileSync(join(dir, file), file);
  g(dir, 'add', file);
  g(dir, 'commit', '-qm', file);
};

const roots: string[] = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

function setup() {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const root = realpathSync(mkdtempSync(join(resolve('.scratch'), 'collect-branches-')));
  roots.push(root);
  const repo = join(root, 'repo');
  mkdirSync(repo);
  g(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'base');
  const add = (name: string) => {
    const wt = join(root, name);
    g(repo, 'worktree', 'add', '-q', wt, '-b', `worktree-agent-${name}`);
    return wt;
  };
  return { repo, add };
}

describe('collectAgentBranches', () => {
  it('classifies clean, dirty, unreported and reported worktrees', () => {
    const { repo, add } = setup();
    add('clean');
    writeFileSync(join(add('dirty'), 'x'), 'x');
    commit(add('noresult'), 'a');
    const done = add('done');
    commit(done, 'b');
    commit(done, 'c');
    mkdirSync(join(done, '.scratch'));
    writeFileSync(join(done, '.scratch', 'builder-result.txt'), 'ok');
    g(repo, 'branch', 'other'); // not a worktree-agent branch: ignored

    const by = Object.fromEntries(collectAgentBranches(repo).map((r) => [r.branch, r]));
    expect(Object.keys(by).sort()).toEqual(['worktree-agent-clean', 'worktree-agent-dirty', 'worktree-agent-done', 'worktree-agent-noresult']);
    expect(by['worktree-agent-clean']).toMatchObject({ worktreeExists: true, clean: true, ahead: 0, hasResult: false });
    expect(by['worktree-agent-dirty']).toMatchObject({ worktreeExists: true, clean: false, ahead: 0, hasResult: false });
    expect(by['worktree-agent-noresult']).toMatchObject({ clean: true, ahead: 1, hasResult: false });
    // The untracked .scratch dir makes `done` read dirty here (real worktrees gitignore it); ahead and hasResult are the point.
    expect(by['worktree-agent-done']).toMatchObject({ ahead: 2, hasResult: true });
  });
});
