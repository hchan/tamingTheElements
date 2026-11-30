import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('builder e2e single completion notice', () => {
  const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');
  it('tells builders to wait for e2e in the same turn and send one final report', () => {
    expect(text).toContain('never background an e2e run and end the turn');
    expect(text).toContain('ONE final report only');
    expect(text).not.toContain('use Bash `run_in_background` for long runs');
  });
  it('brief skeleton carries the same rule', () => {
    const src = readFileSync('tools/ci/pool-launch.ts', 'utf8');
    expect(src).toContain('never background it and end the turn');
  });
});
