import { describe, expect, it } from 'vitest';
import type { Claim } from '../../tools/ci/pool-check';
import { pacingVerdict } from '../../tools/ci/pool-pacing';

const NOW = 100 * 3_600_000;
const m = (...cs: Claim[]) => new Map(cs.map((c) => [c.key as string, c]));
const claim = (slug: string, since: number): Claim => ({ key: `slug:${slug}`, slug, worktree: '/w', since });

describe('pacingVerdict with future-dated claims', () => {
  it('a claim slightly in the future (clock stepped back) counts as brand new', () => {
    expect(pacingVerdict('mine', m(claim('other', NOW + 7000)), NOW, 5).code).toBe(19);
    expect(pacingVerdict('mine', m(claim('other', NOW + 60_000)), NOW).code).toBe(19);
  });
  it('a claim far in the future is a bad record and does not block a launch', () => {
    expect(pacingVerdict('mine', m(claim('other', NOW + 3_600_000)), NOW)).toEqual({ code: 0 });
  });
  it('slightly-future claims count toward the window cap', () => {
    const claims = m(...['a', 'b', 'c', 'd', 'e', 'f'].map((s) => claim(s, NOW + 1000)));
    expect(pacingVerdict('mine', claims, NOW).code).toBe(19);
  });
  it('a far-future claim does not mask a real recent claim', () => {
    expect(pacingVerdict('mine', m(claim('a', NOW + 3_600_000), claim('b', NOW - 1000)), NOW).code).toBe(19);
  });
});
