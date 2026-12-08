import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readClaims, type Claim } from '../../tools/ci/pool-check';
import { pacingVerdict, recentOwnClaim } from '../../tools/ci/pool-pacing';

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
