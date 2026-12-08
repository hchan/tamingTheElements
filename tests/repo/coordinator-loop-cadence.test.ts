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
  it('rule 10 SLO breach, evidence rule, monitor match and pool max 20', () => {
    expect(rule).toContain('An SLO breach is work (owner 2026-12-01)');
    expect(rule).toContain('pnpm slo:check');
    expect(rule).toContain('Evidence rule');
    expect(rule).toContain('`MISSED` and `SLO BREACH`');
    expect(rule).toContain('max 20');
    expect(rule).toContain('clamped to 20');
    expect(rule).not.toContain('max 15');
    expect(rule).not.toContain('clamped to 15');
  });
  it('the tick prompt runs slo:check', () => {
    expect(readFileSync('.claude/tick-prompt.md', 'utf8')).toContain('slo:check');
  });
});
