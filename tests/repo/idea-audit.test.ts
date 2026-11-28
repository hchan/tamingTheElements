import { describe, expect, it } from 'vitest';
import { isStale, newestActivity, STALE_HOURS } from '../../tools/coord/idea-audit';

const H = 3600;
describe('idea-audit age rule', () => {
  const now = 1_000_000;
  it('is stale at exactly the limit, fresh just under', () => {
    expect(isStale(now - STALE_HOURS * H, now)).toBe(true);
    expect(isStale(now - STALE_HOURS * H + 1, now)).toBe(false);
  });
  it('treats missing activity as not stale', () => {
    expect(isStale(null, now)).toBe(false);
    expect(isStale(Number.NaN, now)).toBe(false);
  });
  it('honours a custom limit', () => {
    expect(isStale(now - 2 * H, now, 1)).toBe(true);
  });
  it('newestActivity picks the max and ignores nulls', () => {
    expect(newestActivity([null, 5, 9, 2])).toBe(9);
    expect(newestActivity([null])).toBeNull();
  });
});
