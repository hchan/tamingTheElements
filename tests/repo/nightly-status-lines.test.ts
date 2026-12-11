import { describe, expect, it } from 'vitest';
import * as lines from '../../tools/ci/nightly-status-lines';
import * as status from '../../tools/ci/nightly-status';

const NOW = Date.parse('2026-12-02T12:00:00Z');

describe('nightly-status-lines', () => {
  it('is re-exported by nightly-status', () => {
    expect(status.verdictLine).toBe(lines.verdictLine);
    expect(status.briefLine).toBe(lines.briefLine);
  });

  it('ageText prefers finishedAt and handles garbage', () => {
    expect(lines.ageText({ finishedAt: '2026-12-02T09:00:00Z', startedAt: '' }, NOW)).toBe('3 h old');
    expect(lines.ageText({ finishedAt: '', startedAt: '2026-12-02T10:00:00Z' }, NOW)).toBe('2 h old');
    expect(lines.ageText({ finishedAt: 'x', startedAt: '' }, NOW)).toBe('age unknown');
  });

  it('ageOf handles garbage, future skew, tolerance and rounding', () => {
    expect(lines.ageOf('garbage', NOW)).toBe('age unknown');
    const over = new Date(NOW + lines.FUTURE_SKEW_TOLERANCE_MS + 1000).toISOString();
    expect(lines.ageOf(over, NOW)).toBe('age unknown (timestamp in the future)');
    const inside = new Date(NOW + lines.FUTURE_SKEW_TOLERANCE_MS - 1000).toISOString();
    expect(lines.ageOf(inside, NOW)).toBe('0 h old');
    expect(lines.ageOf(new Date(NOW - 2.6 * 3600_000).toISOString(), NOW)).toBe('3 h old');
  });

  it('otherErrorsNote is empty, singular, plural and clips to 120 chars', () => {
    expect(lines.otherErrorsNote({})).toBe('');
    expect(lines.otherErrorsNote({ otherErrors: [] })).toBe('');
    expect(lines.otherErrorsNote({ otherErrors: ['a'] })).toBe(' (+1 other error: a)');
    expect(lines.otherErrorsNote({ otherErrors: ['a', 'b'] })).toBe(' (+2 other errors: a; b)');
    expect(lines.otherErrorsNote({ otherErrors: ['x'.repeat(200)] })).toBe(` (+1 other error: ${'x'.repeat(120)})`);
  });

  it('staleRedNote is silent at main HEAD and pluralises commits', () => {
    expect(lines.staleRedNote('a'.repeat(40), '2026-12-02T09:00:00Z', 0, NOW)).toBeUndefined();
    expect(lines.staleRedNote('a'.repeat(40), '2026-12-02T09:00:00Z', 1, NOW)).toContain('main is 1 commit ahead');
    expect(lines.staleRedNote('a'.repeat(40), '2026-12-02T09:00:00Z', 3, NOW)).toContain('3 commits ahead');
    expect(lines.staleRedNote('a'.repeat(40), 'bad', undefined, NOW)).toContain('age unknown, main is ? commits');
  });

  it('precheckTestFiles keeps unique vitest files only', () => {
    expect(lines.precheckTestFiles(['tests/a.test.ts > x', ' tests/a.test.ts y', 'tsc error', 'e2e foo'])).toEqual(['tests/a.test.ts']);
    expect(lines.precheckTestFiles(undefined)).toEqual([]);
  });

  it('precheckRerunLine marks STALE or RED, and nothing for same sha or no files', () => {
    const p = 'a'.repeat(40);
    const m = 'b'.repeat(40);
    expect(lines.precheckRerunLine(p, p, ['f.test.ts'], () => true)).toBeUndefined();
    expect(lines.precheckRerunLine(p, m, [], () => true)).toBeUndefined();
    expect(lines.precheckRerunLine(p, m, ['f.test.ts'], () => true)).toContain('PASSED: precheck is STALE');
    expect(lines.precheckRerunLine(p, m, ['f', 'g'], () => false)).toContain('2 files on main FAILED: precheck is still RED');
  });

  it('makeTouchedSince maps paths, shortens shas and swallows git errors', () => {
    const seen: string[][] = [];
    const t = lines.makeTouchedSince((a) => (seen.push([...a]), `${'c'.repeat(40)}\n`), 'n1');
    expect(t('x.spec.ts')).toBe('ccccccc');
    expect(seen[0]).toContain('tests/e2e/x.spec.ts');
    t('tests/e2e/y.spec.ts');
    expect(seen[1]).toContain('tests/e2e/y.spec.ts');
    expect(lines.makeTouchedSince(() => '', 'n1')('x')).toBeUndefined();
    expect(lines.makeTouchedSince(() => { throw new Error('boom'); }, 'n1')('x')).toBeUndefined();
  });

  it('briefLine includes optional parts only when present', () => {
    expect(lines.briefLine({ file: 'x.spec.ts', title: 'T' })).toBe('spec tests/e2e/x.spec.ts | title "T" | rerun `pnpm e2e -- tests/e2e/x.spec.ts`');
    expect(lines.briefLine({ file: 'tests/e2e/x.spec.ts', title: 'T', line: 7, error: 'E' }, 'abc1234')).toBe(
      'spec tests/e2e/x.spec.ts:7 | title "T" | first error: E | rerun `pnpm e2e -- tests/e2e/x.spec.ts` | commit since nightly: abc1234',
    );
  });

  it('prepReasonLines extracts the labelled reason', () => {
    expect(lines.prepReasonLines(['other', `${lines.PREP_REASON_PREFIX}disk full`])).toEqual(['fix worktree prep failed: disk full']);
    expect(lines.prepReasonLines(['other'])).toEqual([]);
  });

  it('originAgeText gives days, hours or undefined', () => {
    expect(lines.originAgeText('2026-11-28T12:00:00Z', NOW)).toBe('origin/main last moved 2026-11-28 (4 days ago)');
    expect(lines.originAgeText('2026-12-01T12:00:00Z', NOW)).toBe('origin/main last moved 2026-12-01 (1 day ago)');
    expect(lines.originAgeText('2026-12-02T11:00:00Z', NOW)).toBe('origin/main last moved 2026-12-02 (1 hour ago)');
    expect(lines.originAgeText('bad', NOW)).toBeUndefined();
    expect(lines.originAgeText(undefined, NOW)).toBeUndefined();
  });

  it('verdictLine covers none, fast-forward, contained and diverged', () => {
    const g = 'd'.repeat(40);
    expect(lines.verdictLine({ ahead: 2 })).toContain('no green full run recorded; main is 2 commits ahead');
    expect(lines.verdictLine({ greenSha: g, originIsAncestor: true, ahead: 1 })).toContain('blocker: none, the push of ddddddd can fast-forward');
    expect(lines.verdictLine({ greenSha: g, greenInOrigin: true })).toContain('already contained in it); main is unknown number of commits ahead');
    expect(lines.verdictLine({ greenSha: g })).toContain('(diverged)');
    expect(lines.verdictLine({ ahead: 0, originCommitIso: '2026-11-28T12:00:00Z', nowMs: NOW })).toMatch(/; origin\/main last moved 2026-11-28 \(4 days ago\)$/);
  });
});
