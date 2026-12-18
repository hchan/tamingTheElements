import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readClaims, type Claim } from '../../tools/ci/pool-check';
import { heldByWorktree, pacingVerdict, recentOwnClaim } from '../../tools/ci/pool-pacing';

const NOW = 100 * 3_600_000;
const m = (...cs: Claim[]) => new Map(cs.map((c) => [c.key as string, c]));

describe('pacingVerdict with corrupt claims', () => {
  it('a NaN-since slug claim of another slug is not a recent claim', () => {
    const claims = m({ key: 'slug:other', slug: 'other', worktree: '/w', since: Number.NaN });
    expect(pacingVerdict('mine', claims, NOW, 5)).toEqual({ code: 0 });
    expect(pacingVerdict('mine', claims, NOW)).toEqual({ code: 0 });
  });
  it('many NaN claims never reach the window cap', () => {
    const claims = m(...['a', 'b', 'c', 'd', 'e', 'f'].map((s) => ({ key: `slug:${s}`, slug: s, worktree: '/w', since: Number.NaN })));
    expect(pacingVerdict('mine', claims, NOW)).toEqual({ code: 0 });
  });
  it('a NaN own claim is not a recent own claim and does not crash', () => {
    const claims = m({ key: 'slug:mine', slug: 'mine', worktree: '/w', since: Number.NaN });
    expect(recentOwnClaim('mine', claims, NOW)).toBeUndefined();
    expect(pacingVerdict('mine', claims, NOW)).toEqual({ code: 0 });
  });
  it('a corrupt record does not mask a real recent claim', () => {
    const claims = m({ key: 'corrupt:x.json', slug: 'corrupt:x.json', worktree: '', since: Number.NaN }, { key: 'slug:other', slug: 'other', worktree: '/w', since: NOW - 1000 });
    expect(pacingVerdict('mine', claims, NOW).code).toBe(19);
  });
});

describe('readClaims corrupt record reporting', () => {
  it('reports a corrupt file once per process and still returns it each call', () => {
    const root = join(process.cwd(), '.scratch', 'pacing-verdict-corrupt-claim', 'locks');
    rmSync(root, { recursive: true, force: true });
    mkdirSync(join(root, 'claims'), { recursive: true });
    writeFileSync(join(root, 'claims', 'bad.json'), '{{');
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(readClaims(root, NOW).size).toBe(1);
    expect(readClaims(root, NOW).size).toBe(1);
    expect(err).toHaveBeenCalledTimes(1);
    expect(pacingVerdict('mine', readClaims(root, NOW), NOW)).toEqual({ code: 0 });
    err.mockRestore();
  });
});

describe('pacingVerdict messages and window edges', () => {
  const at = (slug: string, age: number): Claim => ({ key: `slug:${slug}`, slug, worktree: '/w', since: NOW - age });
  const MIN = 60_000;
  it('gap refusal names the floored age and the ceiled minutes left', () => {
    expect(pacingVerdict('mine', m(at('o', 90_000)), NOW)).toEqual({ code: 19, busy: 'launch pacing: another claim is only 1 min old, retry in 4 min' });
    expect(pacingVerdict('mine', m(at('o', 0)), NOW)).toEqual({ code: 19, busy: 'launch pacing: another claim is only 0 min old, retry in 5 min' });
  });
  it('window refusal counts all claims and waits for the one that frees a slot', () => {
    const claims = m(at('a', 6 * MIN), at('b', 7 * MIN), at('c', 8 * MIN));
    expect(pacingVerdict('mine', claims, NOW)).toEqual({ code: 19, busy: 'launch pacing: 3 claims in the last 10 min, retry in 3 min' });
  });
  it('a claim aged exactly the window is outside it (strict), for others and for the own slug', () => {
    expect(pacingVerdict('mine', m(at('a', 10 * MIN), at('b', 10 * MIN)), NOW)).toEqual({ code: 0 });
    expect(recentOwnClaim('mine', m(at('mine', 10 * MIN)), NOW)).toBeUndefined();
    expect(recentOwnClaim('mine', m(at('mine', 10 * MIN - 1)), NOW)).toBeDefined();
  });
  it('an empty slug is never an own re-claim, so another recent claim still paces it', () => {
    expect(recentOwnClaim('', m(at('', 1000)), NOW)).toBeUndefined();
    expect(pacingVerdict('', m(at('o', 1000)), NOW).code).toBe(19);
  });
  it('heldByWorktree matches only the same worktree on the slug claim', () => {
    const claims = m(at('s', 1000));
    expect(heldByWorktree('s', claims, '/w')).toBe(true);
    expect(heldByWorktree('s', claims, '/other')).toBe(false);
    expect(heldByWorktree('t', claims, '/w')).toBe(false);
  });
});
