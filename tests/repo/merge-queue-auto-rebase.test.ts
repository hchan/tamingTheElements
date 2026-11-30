import { describe, expect, it } from 'vitest';
import { ensureForkFresh, MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';

describe('ensureForkFresh (stale fork auto-rebase)', () => {
  it('does not rebase a fresh branch', () => {
    let rebases = 0;
    const r = ensureForkFresh('b', { behind: () => 3, rebase: () => (rebases++, true) });
    expect(r).toEqual({ ok: true, rebased: false });
    expect(rebases).toBe(0);
  });
  it('rebases a stale branch once, rechecks, and proceeds', () => {
    let behind = MAX_FORK_BEHIND + 5;
    let rebases = 0;
    const r = ensureForkFresh('b', { behind: () => behind, rebase: () => ((behind = 0), ++rebases > 0) });
    expect(r).toEqual({ ok: true, rebased: true });
    expect(rebases).toBe(1);
  });
  it('refuses when the rebase fails (conflicts)', () => {
    const r = ensureForkFresh('b', { behind: () => 99, rebase: () => false });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain('auto-rebase failed');
  });
  it('refuses without a second rebase when still stale after one', () => {
    let rebases = 0;
    const r = ensureForkFresh('b', { behind: () => 99, rebase: () => (rebases++, true) });
    expect(r.ok).toBe(false);
    expect(rebases).toBe(1);
  });
});
