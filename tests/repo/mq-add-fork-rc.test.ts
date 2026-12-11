import { describe, expect, it } from 'vitest';
import { EXIT_STALE_FORK } from '../../tools/ci/merge-queue-pure';
import { EXIT_FORK_TOO_FAR, forkPrecheck } from '../../tools/ci/mq-add-fork-pure';

describe('mq-add fork-too-far rc and limit boundary', () => {
  it('EXIT_FORK_TOO_FAR is the stale-fork rc', () => {
    expect(EXIT_FORK_TOO_FAR).toBe(EXIT_STALE_FORK);
  });
  it('exactly at the limit is accepted', () => {
    expect(forkPrecheck('b', 5, false, 5)).toBeUndefined();
  });
  it('one past the limit is refused with the limit and the override', () => {
    const msg = forkPrecheck('b', 6, false, 5);
    expect(msg).toContain('limit 5');
    expect(msg).toContain('--allow-stale');
  });
});
