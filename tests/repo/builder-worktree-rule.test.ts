import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('builder brief worktree rule', () => {
  const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
  it('requires worktrees only under .claude/worktrees/', () => {
    expect(text).toContain('ONLY under .claude/worktrees/');
  });
  it('asserts pwd and toplevel before any edit and forbids the main checkout', () => {
    expect(text).toContain('`pwd` and `git rev-parse --show-toplevel`');
    expect(text).toContain('must not be the main checkout itself');
  });
});

describe('builders leave a clean worktree', () => {
  it('.gitignore covers root scratch logs and a node_modules symlink', () => {
    let ignored = true;
    try {
      execFileSync('git', ['check-ignore', '-q', '--no-index', '.scratch-foo.log'], { timeout: 60_000 });
    } catch {
      ignored = false;
    }
    expect(ignored, '/.scratch-*.log').toBe(true);
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\/node_modules$/m);
  });
  it('requires an empty git status and the "worktree clean: yes" line', () => {
    const t = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(t).toContain('empty `git status`');
    expect(t).toContain('worktree clean: yes');
  });
});

describe('builders rerun a red on main in the same job', () => {
  it('requires the same spec on main in the same router job with both e2e ran on lines', () => {
    const t = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(t).toContain('rerun that same spec on main in the same router job');
    expect(t).toContain('copy both `e2e ran on:` lines');
  });
});
