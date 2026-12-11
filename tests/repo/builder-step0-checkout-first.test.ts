import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('builder brief step 0 order', () => {
  const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
  const step0 = text.split('\n').find((l) => l.startsWith('1. Before reading anything')) ?? '';
  it('checks out from main before base:check (stale worktrees lack the script)', () => {
    const checkout = step0.indexOf('git checkout -B "$(git branch --show-current)" main');
    const baseCheck = step0.indexOf('base:check');
    expect(checkout).toBeGreaterThanOrEqual(0);
    expect(baseCheck).toBeGreaterThan(checkout);
  });
  it('tells the builder to run git merge main first because its base may be stale', () => {
    expect(step0).toContain('`git merge main` (your base may be stale');
    expect(step0.indexOf('git merge main')).toBeLessThan(step0.indexOf('git rev-parse HEAD'));
  });
});
