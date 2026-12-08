import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SENTENCE =
  'run the before-fix repeat baseline BEFORE any source edit, record it under `.scratch/<wp-id>/`, then edit, then run the after-fix repeat';

describe('builder procedure', () => {
  it('requires the before-fix baseline before any source edit', () => {
    const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(text).toContain(SENTENCE);
  });
});
