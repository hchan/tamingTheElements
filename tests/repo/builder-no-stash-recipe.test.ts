import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const FILE = fileURLToPath(new URL('../../.claude/agents/wp-implementer.md', import.meta.url));
const text = readFileSync(FILE, 'utf8');

describe('wp-implementer revert recipe', () => {
  it('teaches checkout-revert to prove a failing test', () => {
    expect(text).toContain('git checkout main -- <file>');
    expect(text).toContain('git checkout HEAD -- <file>');
  });

  it('says to commit before the revert check', () => {
    expect(text).toMatch(/FIRST commit the change/);
    expect(text).toMatch(/checkout HEAD -- <file>` before a commit restores main/);
  });

  it('forbids git stash', () => {
    expect(text).toMatch(/Never `git stash`/);
  });
});
