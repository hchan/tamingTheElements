import { describe, expect, it } from 'vitest';
import { ageText, FUTURE_SKEW_TOLERANCE_MS, staleRedNote, dedupeByTitle, type NightlyStatus, type TestRef } from '../../tools/ci/nightly-status';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const st = (finishedAt: string, startedAt = ''): NightlyStatus => ({ finishedAt, startedAt }) as unknown as NightlyStatus;

describe('dedupeByTitle', () => {
  it('keeps the same title in different files as separate entries', () => {
    const out = dedupeByTitle([{ file: 'a.spec.ts', title: 't' }, { file: 'b.spec.ts', title: 't' }]);
    expect(out.map((r) => r.file)).toEqual(['a.spec.ts', 'b.spec.ts']);
  });
  it('keeps different titles in one file and preserves order', () => {
    expect(dedupeByTitle([{ file: 'a', title: 'y' }, { file: 'a', title: 'x' }]).map((r) => r.title)).toEqual(['y', 'x']);
  });
  it('collapses repeats into times, summing earlier times, and never drops a red', () => {
    const raw: TestRef[] = [
      { file: 'a', title: 't', line: 3, error: 'boom' },
      { file: 'a', title: 't' },
      { file: 'a', title: 't', times: 3 },
      { file: 'b', title: 't' },
    ];
    const out = dedupeByTitle(raw);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ file: 'a', title: 't', times: 5, line: 3, error: 'boom' });
    expect(out[1]).toEqual({ file: 'b', title: 't' });
    const total = out.reduce((n, r) => n + (r.times ?? 1), 0);
    expect(total).toBe(6);
  });
  it('does not set times on a single entry, does not mutate input, handles empty', () => {
    const raw = [{ file: 'a', title: 't' }];
    expect(dedupeByTitle(raw)[0]).not.toHaveProperty('times');
    expect(raw).toEqual([{ file: 'a', title: 't' }]);
    expect(dedupeByTitle([])).toEqual([]);
  });
  it('does not merge a file/title pair split differently', () => {
    expect(dedupeByTitle([{ file: 'a', title: 'b c' }, { file: 'a b', title: 'c' }])).toHaveLength(2);
  });
});

describe('ageText', () => {
  it('rounds whole hours from finishedAt', () => {
    expect(ageText(st('2026-12-02T09:00:00Z'), NOW)).toBe('3 h old');
    expect(ageText(st('2026-12-02T09:31:00Z'), NOW)).toBe('2 h old');
  });
  it('falls back to startedAt while unfinished', () => {
    expect(ageText(st('', '2026-12-01T12:00:00Z'), NOW)).toBe('24 h old');
  });
  it('says age unknown for missing or invalid timestamps', () => {
    expect(ageText(st('', ''), NOW)).toBe('age unknown');
    expect(ageText(st('not a date'), NOW)).toBe('age unknown');
  });
  it('shows a future timestamp as unknown, never as fresh', () => {
    expect(ageText(st('2026-12-03T12:00:00Z'), NOW)).toBe('age unknown (timestamp in the future)');
  });
  it('tolerates small PC/Mac clock skew: at the limit reads 0 h old, 1 s beyond reads unknown', () => {
    const at = (ms: number) => new Date(NOW + ms).toISOString();
    expect(ageText(st(at(5_000)), NOW)).toBe('0 h old');
    expect(ageText(st(at(FUTURE_SKEW_TOLERANCE_MS)), NOW)).toBe('0 h old');
    expect(ageText(st(at(FUTURE_SKEW_TOLERANCE_MS + 1_000)), NOW)).toBe('age unknown (timestamp in the future)');
  });
  it('staleRedNote shares the age logic (future and invalid never read as fresh)', () => {
    expect(staleRedNote('abcdef0123', '2026-12-03T12:00:00Z', 2, NOW)).toContain('abcdef0 is age unknown (timestamp in the future), main is 2 commits');
    expect(staleRedNote('abcdef0123', 'junk', 1, NOW)).toContain('is age unknown, main is 1 commit ahead');
    expect(staleRedNote('abcdef0123', '2026-12-02T09:00:00Z', 1, NOW)).toContain('is 3 h old');
  });
});
