import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { healRc21 } from '../../tools/ci/mq-auto-merge-main';

const scratch = resolve(__dirname, '../../.scratch');
const git = (cwd: string, ...args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 60_000 });

/** main has an in-progress idea and a spec citing it; branch `b` (worktree `wt`) moves it to done without `added:`. */
function setup(): { repo: string; wt: string } {
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(join(scratch, 'rc21-heal-'));
  const repo = join(root, 'repo');
  mkdirSync(join(repo, 'ideas/in-progress'), { recursive: true });
  mkdirSync(join(repo, 'ideas/done'), { recursive: true });
  mkdirSync(join(repo, 'tests/e2e'), { recursive: true });
  git(root, 'init', '-q', '-b', 'main', repo);
  git(repo, 'config', 'user.email', 't@t');
  git(repo, 'config', 'user.name', 't');
  writeFileSync(join(repo, 'ideas/in-progress/foo.md'), '---\nstatus: idea\n---\n\n# Foo\n');
  writeFileSync(join(repo, 'tests/e2e/x.spec.ts'), '// see ideas/in-progress/foo.md\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'base');
  const wt = join(root, 'wt');
  git(repo, 'worktree', 'add', '-q', '-b', 'b', wt);
  mkdirSync(join(wt, 'ideas/done'), { recursive: true });
  git(wt, 'mv','ideas/in-progress/foo.md', 'ideas/done/foo.md');
  git(wt, 'commit', '-qm', 'move to done');
  return { repo, wt };
}

describe('mq rc21 heal', () => {
  it('commits both known fixes on the branch worktree and requeues once', () => {
    const { repo, wt } = setup();
    const deps = { worktreeOf: (b: string) => (b === 'b' ? wt : undefined), cwd: repo, base: 'main', today: '2026-12-22' };
    const healed = new Set<string>();
    const reds = ['tests/repo/ideas-done-added.test.ts :: x', 'tests/repo/e2e-idea-paths.test.ts :: y'];
    const before = git(repo, 'rev-parse', 'main');
    expect(healRc21('b', reds, healed, deps)).toBe(true);
    expect(readFileSync(join(wt, 'ideas/done/foo.md'), 'utf8')).toMatch(/^---\nadded: 2026-12-22\n/);
    expect(readFileSync(join(wt, 'tests/e2e/x.spec.ts'), 'utf8')).toContain('ideas/done/foo.md');
    expect(git(wt, 'status', '--porcelain')).toBe('');
    expect(git(wt, 'log', '--format=%s', 'main..b').split('\n')[0]).toContain('rc21 auto-heal');
    expect(git(repo, 'rev-parse', 'main')).toBe(before);
    // bounded: a second attempt for the same branch heals nothing
    expect(healRc21('b', reds, healed, deps)).toBe(false);
  });

  it('does not heal an unknown red', () => {
    const { repo, wt } = setup();
    const tip = git(wt, 'rev-parse', 'HEAD');
    const deps = { worktreeOf: () => wt, cwd: repo, base: 'main', today: '2026-12-22' };
    expect(healRc21('b', ['tests/repo/other.test.ts :: z'], new Set(), deps)).toBe(false);
    expect(git(wt, 'rev-parse', 'HEAD')).toBe(tip);
  });
});
