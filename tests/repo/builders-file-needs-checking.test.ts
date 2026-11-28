import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SENTENCE =
  'File every follow-up or "needs checking" item yourself: one file per item in `ideas/brainstorm/` in your own worktree';

describe('builder brief template', () => {
  it('tells builders to file follow-ups as idea files themselves', () => {
    const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(text).toContain(SENTENCE);
  });
});
