import { describe, expect, it } from 'vitest';
import { MAIN_CHECKOUT_CLAIM_MAX_MS, MERGED_CLAIM_GRACE_MS, splitStaleClaims, type StaleClaimProbe } from '../../tools/ci/pool-check-next';

const NOW = 100 * 3_600_000;
const MAIN = '/r';
const probe: StaleClaimProbe = {
  mainCheckout: MAIN,
  exists: (p) => p !== '/w/gone',
  mergedIntoMain: (p) => p === '/w/merged',
};
const claim = (slug: string, worktree: string, age: number) => ({ slug, worktree, since: NOW - age });

describe('pool:check stale in-flight claims', () => {
  it('flags merged, missing and old main-checkout claims, keeps live ones', () => {
    const old = MERGED_CLAIM_GRACE_MS + 1;
    const claims = new Map([
      ['slug:a', claim('a', '/w/merged', old)],
      ['slug:b', claim('b', '/w/gone', 1000)],
      ['slug:c', claim('c', MAIN, MAIN_CHECKOUT_CLAIM_MAX_MS + 1)],
      ['slug:d', claim('d', '/w/live', old)],
      ['slug:e', claim('e', MAIN, 1000)],
      ['slug:f', claim('f', '/w/merged', 1000)],
    ]);
    const { live, lines } = splitStaleClaims(claims, probe, NOW);
    expect(lines).toEqual([
      'stale-claim a: branch merged into main, no commits ahead',
      'stale-claim b: worktree path missing',
      'stale-claim c: held from the main checkout for over 6 h',
    ]);
    expect([...live.keys()]).toEqual(['slug:d', 'slug:e', 'slug:f']);
  });
});
