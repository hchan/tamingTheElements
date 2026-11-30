import { describe, expect, it } from 'vitest';
import { ALLOW_STALE_ENV, staleBaseVerdict } from '../../tools/ci/gate-stale-base';
import { MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';

describe('gate:fast stale base verdict', () => {
  it('passes silently at the limit', () => {
    expect(staleBaseVerdict(MAX_FORK_BEHIND, false)).toEqual({ refuse: false, message: undefined });
    expect(staleBaseVerdict(0, false).refuse).toBe(false);
  });
  it('refuses above the limit and names the count and the rebase command', () => {
    const v = staleBaseVerdict(MAX_FORK_BEHIND + 1, false);
    expect(v.refuse).toBe(true);
    expect(v.message).toContain(String(MAX_FORK_BEHIND + 1));
    expect(v.message).toContain('git rebase main');
    expect(v.message).toContain(ALLOW_STALE_ENV);
  });
  it('only warns under the opt-out', () => {
    const v = staleBaseVerdict(MAX_FORK_BEHIND + 50, true);
    expect(v.refuse).toBe(false);
    expect(v.message).toMatch(/^WARNING/);
  });
  it('names the gate', () => {
    expect(staleBaseVerdict(99, false, 'gate:commit').message).toMatch(/^gate:commit:/);
  });
});
