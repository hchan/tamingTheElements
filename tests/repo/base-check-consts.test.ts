import { describe, expect, it } from 'vitest';
import { EXIT_BASE_STALE, STALE_FORK_THRESHOLD, staleForkWarning } from '../../tools/ci/base-check';

describe('base-check constants', () => {
  it('pins the stale exit code and fork threshold', () => {
    expect(EXIT_BASE_STALE).toBe(9);
    expect(STALE_FORK_THRESHOLD).toBe(20);
  });

  it('warns only above the threshold', () => {
    expect(staleForkWarning(STALE_FORK_THRESHOLD)).toBeNull();
    expect(typeof staleForkWarning(STALE_FORK_THRESHOLD + 1)).toBe('string');
  });
});
