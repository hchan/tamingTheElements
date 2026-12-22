import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

const SCRIPT = join(ROOT, 'tools/ci/builder-worktree-prep.sh');
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/wt-prep-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 60_000 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

function setup(name: string): { repo: string; wt: string } {
  const repo = join(scratch, name);
  git(scratch, 'init', '-q', '-b', 'main', repo);
  mkdirSync(join(repo, 'node_modules'), { recursive: true });
  writeFileSync(join(repo, 'a.txt'), '1');
  git(repo, 'add', 'a.txt');
  git(repo, 'commit', '-qm', 'one');
  const wt = join(scratch, `${name}-wt`);
  git(repo, 'worktree', 'add', '-q', '-b', 'agent-x', wt); // forked at "one"
  writeFileSync(join(repo, 'a.txt'), '2');
  git(repo, 'commit', '-qam', 'two'); // main moves on
  return { repo, wt };
}

const prep = (wt: string) => spawnSync('sh', [SCRIPT], { cwd: wt, encoding: 'utf8', timeout: 60_000 });

describe('tools/ci/builder-worktree-prep.sh', () => {
  it('fast-forwards a stale worktree to local main and links node_modules', () => {
    const { repo, wt } = setup('clean');
    expect(prep(wt).status).toBe(0);
    expect(git(wt, 'rev-parse', 'HEAD')).toBe(git(repo, 'rev-parse', 'main'));
    expect(lstatSync(join(wt, 'node_modules')).isSymbolicLink()).toBe(true);
    expect(existsSync(join(wt, 'node_modules'))).toBe(true);
  });

  it('skips the merge on a dirty tree but still links node_modules', () => {
    const { repo, wt } = setup('dirty');
    writeFileSync(join(wt, 'a.txt'), 'local edit');
    const before = git(wt, 'rev-parse', 'HEAD');
    expect(prep(wt).status).toBe(0);
    expect(git(wt, 'rev-parse', 'HEAD')).toBe(before);
    expect(before).not.toBe(git(repo, 'rev-parse', 'main'));
    expect(existsSync(join(wt, 'node_modules'))).toBe(true);
  });
});
