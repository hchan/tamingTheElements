import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('coordinator loop re-arms the PC gate notify monitor', () => {
  const text = readFileSync('.claude/rules/coordinator-loop.md', 'utf8');
  it('rule 6 says the monitor expires after 30 min and is re-armed each tick', () => {
    expect(text).toContain('**Re-arm on expiry:**');
    expect(text).toContain('expires after 30 min');
    expect(text).toContain('every tick checks that the pc-gate-notify monitor is still running');
    expect(text).toContain('starts a new `tail -F` Monitor the same tick');
  });
});
