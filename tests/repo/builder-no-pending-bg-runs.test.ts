// Pins the no-pending-background-run rule in the wp-implementer agent file
// (idea builder-brief-no-pending-bg-runs-1223).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const text = readFileSync('.claude/agents/wp-implementer.md', 'utf8');

describe('wp-implementer background-run rule', () => {
  const at = text.indexOf('Long runs:');
  const rule = at < 0 ? '' : text.slice(at, text.indexOf('\n', at));
  it('has the Long runs rule line', () => {
    expect(at).toBeGreaterThan(-1);
  });
  it('says gates and measurements run in the foreground with no timeout wrapper', () => {
    expect(rule).toContain('FOREGROUND');
    expect(rule).toContain('no `timeout` wrapper');
  });
  it('forbids ending the turn with a pending background run', () => {
    expect(rule).toContain('never end the turn while a background run you started is pending');
  });
  it('requires waiting for the completion notification when backgrounded', () => {
    expect(rule).toContain('wait for its completion notification before reporting');
  });
});
