import { describe, expect, it } from 'vitest';
import { ORPHAN_MIN_AGE_MS, orphanNote } from '../../tools/ci/pool-claim-orphan';
import type { Claim } from '../../tools/ci/pool-lock-verdict';

const NOW = 10_000_000_000;
const claim = (ageMs: number): Claim => ({ slug: 'a', worktree: '/w/a', since: NOW - ageMs, key: 'sim' });

describe('orphanNote (pool:check claimed, not launched)', () => {
  it('flags an old claim with no worktree activity, with its age', () => {
    expect(orphanNote(claim(65 * 60_000), NOW, () => undefined)).toBe('claimed, not launched (1h05m old)');
    expect(orphanNote(claim(65 * 60_000), NOW, () => NOW - 30 * 60_000)).toBe('claimed, not launched (1h05m old)');
  });
  it('stays quiet for a young claim or a worktree with recent activity', () => {
    expect(orphanNote(claim(ORPHAN_MIN_AGE_MS - 1), NOW, () => undefined)).toBeUndefined();
    expect(orphanNote(claim(65 * 60_000), NOW, () => NOW - 2 * 60_000)).toBeUndefined();
  });
});
