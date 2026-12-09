import { describe, expect, it } from 'vitest';
import { type EvidenceCheck, type EvidenceRow, pruneEvidence } from '../../tools/ci/evidence';

const NOW = '2026-12-09T00:00:00.000Z';
const row = (check: EvidenceCheck, at: string, sha = 'a'): EvidenceRow => ({
  sha, tree: 't', check, verdict: 'ok', coverage: 'full', ranOn: 'pc', at, logRef: 'l',
});

describe('pruneEvidence', () => {
  it('returns [] for an empty list', () => {
    expect(pruneEvidence([], NOW)).toEqual([]);
  });

  it('keeps the newest row per check when every row is old', () => {
    const rows = [
      row('unit', '2026-01-01T00:00:00Z', '1'),
      row('unit', '2026-02-01T00:00:00Z', '2'),
      row('e2e-full', '2026-01-05T00:00:00Z', '3'),
    ];
    expect(pruneEvidence(rows, NOW).map((r) => r.sha)).toEqual(['2', '3']);
  });

  it('drops old rows and keeps recent ones in a mix', () => {
    const rows = [
      row('unit', '2026-01-01T00:00:00Z', 'old-unit'),
      row('unit', '2026-12-08T00:00:00Z', 'new-unit'),
      row('gate-commit', '2026-11-20T00:00:00Z', 'recent-gate'),
      row('gate-commit', '2026-10-01T00:00:00Z', 'old-gate'),
    ];
    expect(pruneEvidence(rows, NOW).map((r) => r.sha)).toEqual(['new-unit', 'recent-gate']);
  });

  it('honours keepDays', () => {
    const rows = [row('unit', '2026-12-01T00:00:00Z', 'x'), row('unit', '2026-12-08T00:00:00Z', 'y')];
    expect(pruneEvidence(rows, NOW, 3).map((r) => r.sha)).toEqual(['y']);
  });

  it('keeps rows with an unreadable date', () => {
    const rows = [row('unit', 'not a date', 'bad'), row('unit', '2026-01-01T00:00:00Z', 'old')];
    expect(pruneEvidence(rows, NOW).map((r) => r.sha)).toEqual(['bad', 'old']);
  });

  it('preserves input order', () => {
    const rows = [
      row('e2e-full', '2026-12-08T00:00:00Z', 'c'),
      row('unit', '2026-12-07T00:00:00Z', 'a'),
      row('gate-commit', '2026-12-08T12:00:00Z', 'b'),
    ];
    expect(pruneEvidence(rows, NOW).map((r) => r.sha)).toEqual(['c', 'a', 'b']);
  });
});
