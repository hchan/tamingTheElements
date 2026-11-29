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
