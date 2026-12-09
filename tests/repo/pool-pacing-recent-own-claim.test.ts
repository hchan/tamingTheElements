import { describe, expect, it } from 'vitest';
import type { Claim } from '../../tools/ci/pool-check';
import { PACING_WINDOW_MS, recentOwnClaim } from '../../tools/ci/pool-pacing';

const NOW = 1_000_000_000;
const claim = (slug: string, since: number, worktree = 'wt-a'): Claim => ({ slug, worktree, since, key: `slug:${slug}` });
const mapOf = (...cs: Claim[]): Map<string, Claim> => new Map(cs.map((c) => [`slug:${c.slug}`, c]));

describe('recentOwnClaim', () => {
  it('returns the claim of the same slug inside the window', () => {
    const c = claim('a', NOW - 60_000);
    expect(recentOwnClaim('a', mapOf(c), NOW)).toBe(c);
  });
  it('recognises the slug claim whichever worktree holds it', () => {
    const c = claim('a', NOW - 1_000, 'wt-other');
    expect(recentOwnClaim('a', mapOf(c), NOW)).toBe(c);
  });
  it('is recent just under the window and not recent exactly at it', () => {
    expect(recentOwnClaim('a', mapOf(claim('a', NOW - PACING_WINDOW_MS + 1)), NOW)).toMatchObject({ slug: 'a', since: NOW - PACING_WINDOW_MS + 1 });
    expect(recentOwnClaim('a', mapOf(claim('a', NOW - PACING_WINDOW_MS)), NOW)).toBeUndefined();
  });
  it('ignores a claim older than the window', () => {
    expect(recentOwnClaim('a', mapOf(claim('a', NOW - PACING_WINDOW_MS - 1)), NOW)).toBeUndefined();
  });
  it('ignores another slug claim', () => {
    expect(recentOwnClaim('a', mapOf(claim('b', NOW - 1_000)), NOW)).toBeUndefined();
  });
  it('returns undefined for empty claims and for an empty slug', () => {
    expect(recentOwnClaim('a', new Map(), NOW)).toBeUndefined();
    expect(recentOwnClaim('', mapOf(claim('', NOW - 1_000)), NOW)).toBeUndefined();
  });
});
