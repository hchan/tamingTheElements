import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const SENTENCE =
  'make one trial Write to `.scratch/<wp-id>/trial`; if that Write is refused (permission denied), write a builder result with skip reason "permission refused" and stop, without retrying or working around it';

describe('builder procedure', () => {
  it('makes a trial Write first and stops on permission refusal', () => {
    const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
    expect(text).toContain(SENTENCE);
  });
});
