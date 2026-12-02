import { describe, expect, it } from 'vitest';
import { originAgeText, verdictLine } from '../../tools/ci/nightly-status';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const g = 'abcdef1234567890';

describe('verdictLine origin age', () => {
  it('names the date and days since origin/main last moved', () => {
    const l = verdictLine({ greenSha: g, originIsAncestor: false, greenInOrigin: true, ahead: 4759, originCommitIso: '2026-11-28T09:00:00+01:00', nowMs: NOW });
    expect(l).toContain('origin/main last moved 2026-11-28 (4 days ago)');
  });
  it('uses hours under a day and singular for one day', () => {
    expect(originAgeText('2026-12-02T07:00:00Z', NOW)).toBe('origin/main last moved 2026-12-02 (5 hours ago)');
    expect(originAgeText('2026-12-01T10:00:00Z', NOW)).toContain('(1 day ago)');
  });
  it('prints no age without input or with a bad date', () => {
    expect(verdictLine({ ahead: 5 })).not.toContain('last moved');
    expect(verdictLine({ ahead: 5, originCommitIso: 'nope', nowMs: NOW })).not.toContain('last moved');
  });
});
