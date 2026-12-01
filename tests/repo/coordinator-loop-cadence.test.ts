import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('coordinator-loop rule 9 cadence', () => {
  const rule = readFileSync('.claude/rules/coordinator-loop.md', 'utf8');
  it('links the canonical cadence and cites check:builder --pc-only', () => {
    expect(rule).toContain('docs/OPTIMISTIC-CI.md#cadence');
    expect(rule).toContain('check:builder --pc-only');
  });
  it('no longer says a fallback gate never counts', () => {
    expect(rule).not.toContain('run a full gate before merge');
  });
});
