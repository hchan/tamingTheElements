import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('wp-implementer agent brief', () => {
  it('tells zsh builders to use pipestatus[1], not only bash PIPESTATUS', () => {
    const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(text).toContain('zsh');
    expect(text).toContain('pipestatus[1]');
  });
});
