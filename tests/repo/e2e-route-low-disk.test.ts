import { describe, expect, it } from 'vitest';
import { buildSpec, fetchPlan, FETCH_SKIP_BELOW, FETCH_TRIM_BELOW } from '../../tools/ci/e2e-route-remote';
import { dropStaleShots, isStaleShots } from '../../tools/ci/pc-snapshot';
import { P } from './e2e-route-testkit';

describe('stale .scratch/pc-shots', () => {
  it('is detected and dropped from include/fetch lists', () => {
    expect(isStaleShots('.scratch/pc-shots')).toBe(true);
    expect(isStaleShots('./.scratch/pc-shots/a.png')).toBe(true);
    expect(isStaleShots('.scratch/pc-shots-new/a.png')).toBe(false);
    expect(dropStaleShots(['a/b', '.scratch/pc-shots/x.png'])).toEqual(['a/b']);
  });
  it('is not requested back from the PC', () => {
    const p = P('run', '--', '--pc-fetch', '.scratch/pc-shots', '--pc-fetch', '.scratch/mine');
    const spec = buildSpec(p, '20260101-000000-short-abcdef', 'short', { sha: 'abc1234', bytes: 0 });
    expect(spec.fetch).toEqual(['.scratch/mine']);
  });
});

describe('fetchPlan (low Mac disk)', () => {
  it('fetches normally with plenty of space or unknown space', () => {
    expect(fetchPlan(undefined)).toEqual({ skip: false, capMb: undefined });
    expect(fetchPlan(FETCH_TRIM_BELOW)).toEqual({ skip: false, capMb: undefined });
  });
  it('drops traces under the trim floor and skips under the skip floor', () => {
    expect(fetchPlan(FETCH_TRIM_BELOW - 1)).toEqual({ skip: false, capMb: 0 });
    expect(fetchPlan(FETCH_SKIP_BELOW)).toEqual({ skip: false, capMb: 0 });
    expect(fetchPlan(FETCH_SKIP_BELOW - 1)).toEqual({ skip: true });
  });
});
