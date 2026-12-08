import { describe, expect, it } from 'vitest';
import { greenLine } from '../../tools/ci/commit-pipeline';

describe('greenLine', () => {
  it('null prints none and STALE', () => {
    expect(greenLine(null)).toBe('newest PC green: none (nightly target: STALE >6h)');
  });
  it('fresh green with a behind count', () => {
    expect(greenLine({ sha: 'abc1234', ageH: 2, behind: 5, staleForNightly: false })).toBe('newest PC green: abc1234 2h old, 5 behind main (nightly target: fresh)');
  });
  it('unknown behind prints ?', () => {
    expect(greenLine({ sha: 'abc1234', ageH: 2, behind: null, staleForNightly: false })).toBe('newest PC green: abc1234 2h old, ? behind main (nightly target: fresh)');
  });
  it('stale green prints STALE', () => {
    expect(greenLine({ sha: 'def5678', ageH: 9, behind: 0, staleForNightly: true })).toBe('newest PC green: def5678 9h old, 0 behind main (nightly target: STALE >6h)');
  });
});
