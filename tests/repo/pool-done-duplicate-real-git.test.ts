import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { branchDoneIsStale, branchDuplicatesMain, queuedDoneChecker, type Git } from '../../tools/ci/pool-done';

const root = join(process.cwd(), '.scratch', 'pool-done-real-git');
let dir = '';
const sh = (args: string[], input?: string): string => execFileSync('git', args, { cwd: dir, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], timeout: 60_000, env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
const git: Git = (args, input) => sh(args, input);
const write = (rel: string, text: string): void => { mkdirSync(join(dir, rel, '..'), { recursive: true }); writeFileSync(join(dir, rel), text); };
const commit = (msg: string): void => { sh(['add', '-A']); sh(['commit', '-q', '-m', msg]); };

beforeAll(() => {
  mkdirSync(root, { recursive: true });
  dir = mkdtempSync(join(root, 'r-'));
  sh(['init', '-q', '-b', 'main']);
  write('ideas/brainstorm/base.md', 'x\n');
  commit('base');
});
afterAll(() => { rmSync(root, { recursive: true, force: true }); });

describe('duplicate and stale branch detection against real git', () => {
  it('a branch whose patch is on main under a different subject (patch-id twin) is a duplicate', () => {
    sh(['checkout', '-q', '-b', 'twin', 'main']);
    write('a.txt', 'work\n');
    commit('Work, builder wording (s1)');
    sh(['checkout', '-q', 'main']);
    write('a.txt', 'work\n');
    commit('Work, main wording (s1)');
    expect(sh(['cherry', 'main', 'twin']).startsWith('-')).toBe(true);
    expect(branchDuplicatesMain('twin', git)).toBe(true);
  });

  it('an identical subject older than the 3000-commit window is still a duplicate (and built-on-branch is dropped)', () => {
    sh(['checkout', '-q', '-b', 'old', 'main']);
    write('old.txt', 'different\n');
    commit('Old work (s2)');
    sh(['checkout', '-q', 'main']);
    write('old.txt', 'other bytes\n');
    commit('Old work (s2)');
    const lines = Array.from({ length: 3100 }, (_, i) => `commit refs/heads/main\ncommitter t <t@t> ${String(1_800_000_000 + i)} +0000\ndata 1\nf\nfrom refs/heads/main^0\n\n`).join('');
    sh(['fast-import', '--quiet', '--force'], lines);
    sh(['reset', '-q', '--hard', 'main']);
    expect(sh(['cherry', 'main', 'old']).startsWith('+')).toBe(true);
    expect(branchDuplicatesMain('old', git)).toBe(true);
    expect(queuedDoneChecker('me', git, () => undefined)('s2')).toBeUndefined();
  });

  it('control: a branch with a subject and patch not on main is not a duplicate and still counts as built', () => {
    sh(['checkout', '-q', '-b', 'worktree-agent-new', 'main']);
    write('n.txt', 'new\n');
    commit('Brand new (s3)');
    sh(['checkout', '-q', 'main']);
    expect(branchDuplicatesMain('worktree-agent-new', git)).toBe(false);
    expect(queuedDoneChecker('me', git, () => undefined)('s3')).toContain('worktree-agent-new');
  });

  it('a reopened idea (done twin inherited by the branch, open in brainstorm on main) is stale; a fresh done move is not', () => {
    write('ideas/done/re.md', 'done\n');
    write('ideas/brainstorm/fresh.md', 'open\n');
    commit('ship re');
    sh(['checkout', '-q', '-b', 'inherits', 'main']);
    write('z.txt', 'z\n');
    commit('unrelated');
    sh(['checkout', '-q', 'main']);
    sh(['mv', 'ideas/done/re.md', 'ideas/brainstorm/re.md']);
    commit('reopen re');
    sh(['checkout', '-q', '-b', 'moves', 'main']);
    sh(['mv', 'ideas/brainstorm/fresh.md', 'ideas/done/fresh.md']);
    commit('finish fresh');
    sh(['checkout', '-q', 'main']);
    expect(branchDoneIsStale('re', 'inherits', git)).toBe(true);
    expect(branchDoneIsStale('fresh', 'moves', git)).toBe(false);
  });
  it('a reopened idea that main moved back to ideas/in-progress is stale too', () => {
    sh(['checkout', '-q', 'main']);
    write('ideas/done/re2.md', 'done\n');
    commit('ship re2');
    sh(['checkout', '-q', '-b', 'inherits2', 'main']);
    write('z2.txt', 'z\n');
    commit('unrelated 2');
    sh(['checkout', '-q', 'main']);
    mkdirSync(join(dir, 'ideas/in-progress'), { recursive: true });
    sh(['mv', 'ideas/done/re2.md', 'ideas/in-progress/re2.md']);
    commit('triage re2 to in-progress');
    expect(branchDoneIsStale('re2', 'inherits2', git)).toBe(true);
  });
});
