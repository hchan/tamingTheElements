import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
const ci = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');

describe('builders do not duplicate merge:queue gate:fast', () => {
  it('wp-implementer runs only own tests and eslint, skips gate:fast', () => {
    expect(doc).toContain('run NO `gate:fast` in the worktree');
    expect(doc).toContain('merge:queue runs gate:fast');
    expect(doc).toContain('ONE final report');
  });
  it('cadence doc says merge:queue runs the per-merge gate:fast', () => {
    expect(ci).toContain('run by `merge:queue`, not by the builder');
  });
});
