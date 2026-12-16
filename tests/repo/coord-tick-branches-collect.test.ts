import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { agentBranchLines, collectAgentBranches, type AgentBranch, type GitRunner } from '../../tools/ci/coord-tick-branches';

/** Runs git; stderr is captured and must stay empty. */
const g = (cwd: string, ...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8', timeout: 60_000 });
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

describe('collectAgentBranches failing-first marker', () => {
  it('reads `failing first: MISSING` from builder-result.txt and flags the row', () => {
    const { repo, add } = setup();
    const wt = add('nofirst');
    commit(wt, 'a');
    mkdirSync(join(wt, '.scratch'));
    writeFileSync(join(wt, '.scratch', 'builder-result.txt'), 'sha: abc\nfailing first: MISSING\nworktree clean: yes\n');
    const found = collectAgentBranches(repo);
    if (!Array.isArray(found)) throw new Error(found.error);
    const row = found.find((r) => r.branch === 'worktree-agent-nofirst');
    expect(row).toMatchObject({ hasResult: true, failingFirstMissing: true });
    expect(agentBranchLines(found).join('\n')).toContain('failing first MISSING');
  });
});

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

    const found = collectAgentBranches(repo);
    if (!Array.isArray(found)) throw new Error(found.error);
    const by = Object.fromEntries(found.map((r) => [r.branch, r]));
    expect(Object.keys(by).sort()).toEqual(['worktree-agent-clean', 'worktree-agent-dirty', 'worktree-agent-done', 'worktree-agent-noresult']);
    expect(by['worktree-agent-clean']).toMatchObject({ worktreeExists: true, clean: true, ahead: 0, hasResult: false });
    expect(by['worktree-agent-dirty']).toMatchObject({ worktreeExists: true, clean: false, ahead: 0, hasResult: false });
    expect(by['worktree-agent-noresult']).toMatchObject({ clean: true, ahead: 1, hasResult: false });
    // The untracked .scratch dir makes `done` read dirty here (real worktrees gitignore it); ahead and hasResult are the point.
    expect(by['worktree-agent-done']).toMatchObject({ ahead: 2, hasResult: true });
  });

  it('returns an empty list when git succeeds with no agent worktrees', () => {
    expect(collectAgentBranches(setup().repo)).toEqual([]);
  });

  it('returns an error marker, not an empty list, when git worktree list fails', () => {
    // .scratch sits inside the parent checkout: stop git's upward search at the fixture's parent.
    mkdirSync(resolve('.scratch'), { recursive: true });
    const notRepo = realpathSync(mkdtempSync(join(resolve('.scratch'), 'collect-branches-nogit-')));
    roots.push(notRepo);
    const prev = process.env.GIT_CEILING_DIRECTORIES;
    process.env.GIT_CEILING_DIRECTORIES = dirname(notRepo);
    let out;
    try { out = collectAgentBranches(notRepo); } finally {
      if (prev === undefined) delete process.env.GIT_CEILING_DIRECTORIES;
      else process.env.GIT_CEILING_DIRECTORIES = prev;
    }
    expect(Array.isArray(out)).toBe(false);
    const lines = agentBranchLines(out);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^RED agent branches: git worktree list failed: .+/);
  });

  it('a failing call marks the branch needs-look with the command, never nothing-to-merge', () => {
    const { repo, add } = setup();
    add('flaky');
    const real: GitRunner = (args, cwd) => {
      const r = spawnSync('git', args, { encoding: 'utf8', cwd, timeout: 60_000 });
      return { ok: r.status === 0, out: r.status === 0 ? r.stdout : '' };
    };
    const failing: GitRunner = (args, cwd) => (args[0] === 'rev-list' || args[0] === 'status' ? { ok: false, out: '' } : real(args, cwd));
    const rows = collectAgentBranches(repo, failing) as AgentBranch[];
    expect(rows[0]?.gitFailed).toContain('git status --porcelain');
    const text = agentBranchLines(rows).join('\n');
    expect(text).not.toContain('nothing to merge');
    expect(text).toContain('needs look: worktree-agent-flaky (git failed: git status --porcelain');
  });
});
