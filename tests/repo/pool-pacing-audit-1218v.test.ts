import { describe, expect, it } from 'vitest';
import type { Claim } from '../../tools/ci/pool-check';
import { heldByWorktree, pacingVerdict, recentOwnClaim } from '../../tools/ci/pool-pacing';

const NOW = 100 * 3_600_000;
const MIN = 60_000;
const m = (...cs: Claim[]) => new Map(cs.map((c) => [c.key as string, c]));
const claim = (slug: string, ageMs: number): Claim => ({ key: `slug:${slug}`, slug, worktree: '/w', since: NOW - ageMs });

describe('pacingVerdict boundaries (audit 1218v)', () => {
  it('gap is strict: exactly 5 min old passes, 1 ms younger is refused with a ceil minute', () => {
    expect(pacingVerdict('me', m(claim('o', 5 * MIN)), NOW)).toEqual({ code: 0 });
    const r = pacingVerdict('me', m(claim('o', 5 * MIN - 1)), NOW);
    expect(r.code).toBe(19);
    expect(r.busy).toBe('launch pacing: another claim is only 4 min old, retry in 1 min');
  });
  it('a claim of age exactly 0 still counts; exactly the 10 min window does not', () => {
    expect(pacingVerdict('me', m(claim('o', 0)), NOW).code).toBe(19);
    expect(pacingVerdict('me', m(claim('o', 10 * MIN)), NOW)).toEqual({ code: 0 });
    expect(pacingVerdict('me', m(claim('o', 10 * MIN), claim('p', 6 * MIN)), NOW)).toEqual({ code: 0 });
  });
  it('low load threshold is strict at 20 and relaxes the gap to 30 s', () => {
    expect(pacingVerdict('me', m(claim('o', 40_000)), NOW, 19.9)).toEqual({ code: 0 });
    expect(pacingVerdict('me', m(claim('o', 40_000)), NOW, 20).code).toBe(19);
    expect(pacingVerdict('me', m(claim('o', 20_000)), NOW, 0).code).toBe(19);
  });
  it('window cap: 2 claims refuse (retry from the 2nd newest), 1 does not; low load allows 4 but not 5', () => {
    const r = pacingVerdict('me', m(claim('a', 6 * MIN), claim('b', 8 * MIN)), NOW);
    expect(r.busy).toBe('launch pacing: 2 claims in the last 10 min, retry in 2 min');
    expect(pacingVerdict('me', m(claim('a', 6 * MIN)), NOW)).toEqual({ code: 0 });
    const four = ['a', 'b', 'c', 'd'].map((s, i) => claim(s, (1 + i) * MIN));
    expect(pacingVerdict('me', m(...four), NOW, 5)).toEqual({ code: 0 });
    const five = ['a', 'b', 'c', 'd', 'e'].map((s, i) => claim(s, (1 + i) * MIN));
    expect(pacingVerdict('me', m(...five), NOW, 5).busy).toBe('launch pacing: 5 claims in the last 10 min, retry in 5 min');
  });
  it('non-slug keys are ignored, and a recent own claim is never paced', () => {
    const other: Claim = { key: 'file:x', slug: 'o', worktree: '/w', since: NOW - 1000 };
    expect(pacingVerdict('me', m(other), NOW)).toEqual({ code: 0 });
    expect(pacingVerdict('me', m(claim('me', MIN), claim('o', MIN)), NOW)).toEqual({ code: 0 });
  });
  it('recentOwnClaim window is strict and heldByWorktree compares the worktree', () => {
    expect(recentOwnClaim('me', m(claim('me', 10 * MIN - 1)), NOW)?.slug).toBe('me');
    expect(recentOwnClaim('me', m(claim('me', 10 * MIN)), NOW)).toBeUndefined();
    expect(recentOwnClaim('', m(claim('', MIN)), NOW)).toBeUndefined();
    expect(heldByWorktree('me', m(claim('me', 0)), '/w')).toBe(true);
    expect(heldByWorktree('me', m(claim('me', 0)), '/x')).toBe(false);
  });
});
