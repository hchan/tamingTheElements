import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SENTENCE =
  "read that idea's Findings section before measuring anything; measurements already recorded there are not repeated.";

describe('builder brief template', () => {
  it('tells builders to read the idea Findings before measuring', () => {
    const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(text).toContain(SENTENCE);
  });
});
