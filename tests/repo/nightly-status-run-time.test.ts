import { describe, expect, it } from 'vitest';
import { morningReport } from '../../tools/ci/nightly-fix-logic-report';
import type { FixStatus } from '../../tools/ci/nightly-fix-logic-types';
import { finishStatus, parseResults, pendingStatus, summaryLine, validateStatus } from '../../tools/ci/nightly-status';

const SHA = 'a'.repeat(40);
const NOW = Date.parse('2026-12-09T07:00:00Z');

describe('nightly status run time', () => {
  it('prints Playwright run time next to submit-to-collect time', () => {
    const results = parseResults({ suites: [], stats: { duration: 3_900_000, unexpected: 0, skipped: 0 } });
    expect(results.durationMs).toBe(3_900_000);
    const st = finishStatus(pendingStatus(SHA, 'raw-1', '2026-12-09T01:00:00Z'), 0, results, [], '2026-12-09T02:30:00Z', 'pc');
    expect(st.playwrightMs).toBe(3_900_000);
    expect(st.durationMs).toBe(5_400_000);
    expect(summaryLine(st)).toContain('playwright 1h05m / submit-to-collect 1h30m, ');
    expect(validateStatus(JSON.parse(JSON.stringify(st)))).toBeDefined();
  });
  it('keeps the old summary when the report has no duration', () => {
    const st = finishStatus(pendingStatus(SHA, 'raw-1', '2026-12-09T01:00:00Z'), 0, { passed: 1, failed: [], flaky: [] }, [], '2026-12-09T02:30:00Z', 'pc');
    expect(summaryLine(st)).toMatch(/^full e2e: 1h30m, 1 tests/);
  });
});

describe('stale needs-human', () => {
  const fix: FixStatus = { schema: 1, state: 'needs-human', sha: SHA, finishedAt: '2026-12-08T03:00:00Z', pushed: false, results: [], blockers: [] };
  const green = (sha: string, finishedAt: string) => ({ ...pendingStatus(sha, 'r', '2026-12-09T01:00:00Z'), state: 'pass' as const, finishedAt, exit: 0 });
  it('shows needs-human for the same night still red', () => {
    const red = { ...green(SHA, '2026-12-08T02:00:00Z'), state: 'red' as const };
    expect(morningReport({ status: red, fix, push: undefined, nowMs: NOW }).join('\n')).toContain('nightly fix: needs-human');
  });
  it('hides it once a later green run exists, on the same sha or a later night', () => {
    for (const g of [green(SHA, '2026-12-09T02:00:00Z'), green('b'.repeat(40), '2026-12-09T02:00:00Z')])
      expect(morningReport({ status: g, fix, push: undefined, nowMs: NOW }).join('\n')).not.toContain('needs-human');
  });
});
