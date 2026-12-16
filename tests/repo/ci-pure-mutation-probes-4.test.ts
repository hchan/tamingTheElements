/** Cases added after mutation probes of gate-pure and pc-gate-stale (idea mutation-probe-ci-gate-pure-1216). */
import { describe, expect, it } from 'vitest';
import { firstErrorLine, hookMayRunT1, skipReason } from '../../tools/ci/gate-pure';
import { freshSubmitHint, SLOT_MS } from '../../tools/ci/pc-gate-stale';

describe('hookMayRunT1 boundary and window', () => {
  it('a median of exactly 600 s still lets the hook run', () => {
    expect(hookMayRunT1([{ totalSec: 600 }, { totalSec: 600 }, { totalSec: 600 }])).toBe(true);
    expect(hookMayRunT1([{ totalSec: 601 }, { totalSec: 601 }, { totalSec: 601 }])).toBe(false);
  });
  it('only the newest three stamps count', () => {
    const slow = { totalSec: 900 };
    const fast = { totalSec: 10 };
    expect(hookMayRunT1([slow, slow, fast, fast])).toBe(false);
  });
});

describe('firstErrorLine length cap', () => {
  it('cuts at exactly 200 characters', () => {
    const line = `error ${'x'.repeat(400)}`;
    expect(firstErrorLine(line)).toHaveLength(200);
  });
});

describe('skipReason', () => {
  it('any non-zero build exit (even 1) skips size:check', () => {
    expect(skipReason('size:check', [{ name: 'build', code: 1 }])).toBe('skipped: build failed');
  });
});

describe('freshSubmitHint pending boundary', () => {
  const now = new Date(2026, 5, 10, 12, 0, 0);
  const base = { state: 'pending', sha: 'aaaaaaa1' };
  it('exactly one slot old is not yet over one slot', () => {
    expect(freshSubmitHint({ ...base, pendingSince: now.getTime() - SLOT_MS }, 'bbbbbbb2', now)).toContain('no action needed');
  });
  it('a null pendingSince is unknown age, not over a slot', () => {
    expect(freshSubmitHint({ ...base, pendingSince: null }, 'bbbbbbb2', now)).toContain('no action needed');
  });
});
