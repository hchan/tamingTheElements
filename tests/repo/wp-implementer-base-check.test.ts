import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('wp-implementer agent', () => {
  const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
  it('runs base:check --fix as step 0, before reading anything', () => {
    const step0 = text.split('\n').find((l) => l.startsWith('1. Before reading anything')) ?? '';
    expect(step0).toContain('corepack pnpm base:check --fix');
    expect(step0).toContain('first command');
  });
  it('asks for both shas in the report', () => {
    expect(text).toContain('state both shas');
  });
});
