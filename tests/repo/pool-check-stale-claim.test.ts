import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAIN_CHECKOUT_CLAIM_MAX_MS, MERGED_CLAIM_GRACE_MS, staleClaimReason, type StaleClaimProbe } from '../../tools/ci/pool-check-next';
import { lockVerdict, readClaims, staleLocation, writeClaims } from '../../tools/ci/pool-check';

const NOW = 100 * 3_600_000;
const MAIN = '/main';
const probe = (over: Partial<StaleClaimProbe> = {}): StaleClaimProbe => ({ mainCheckout: MAIN, exists: () => true, mergedIntoMain: () => false, ...over });
const c = (worktree: string, age: number) => ({ worktree, since: NOW - age });

describe('staleClaimReason', () => {
  it('live claim is not stale', () => {
    expect(staleClaimReason(c('/w/a', MERGED_CLAIM_GRACE_MS + 1), probe(), NOW)).toBeUndefined();
  });
  it('missing worktree is stale, even when fresh', () => {
    expect(staleClaimReason(c('/w/gone', 0), probe({ exists: () => false }), NOW)).toBe('worktree path missing');
  });
  it('merged branch is stale only after the grace', () => {
    const p = probe({ mergedIntoMain: () => true });
    expect(staleClaimReason(c('/w/a', MERGED_CLAIM_GRACE_MS + 1), p, NOW)).toMatch(/merged into main/);
    expect(staleClaimReason(c('/w/a', MERGED_CLAIM_GRACE_MS), p, NOW)).toBeUndefined();
  });
  it('main-checkout claim is stale only after the max age, never via the merged check', () => {
    const p = probe({ mergedIntoMain: () => true });
    expect(staleClaimReason(c(MAIN, MAIN_CHECKOUT_CLAIM_MAX_MS), p, NOW)).toBeUndefined();
    expect(staleClaimReason(c(MAIN, MAIN_CHECKOUT_CLAIM_MAX_MS + 1), p, NOW)).toMatch(/main checkout/);
  });
  it('empty worktree path is stale', () => {
    expect(staleClaimReason(c('', 0), probe({ exists: (p) => p !== '' }), NOW)).toBe('worktree path missing');
  });
  it('a claim with a non-numeric since is reported as corrupt, not silently held', () => {
    const r = staleClaimReason({ worktree: '/w/a', since: Number.NaN }, probe(), NOW);
    expect(r).toMatch(/corrupt/);
  });
});

describe('staleLocation', () => {
  const files = (m: Record<string, string>) => (rel: string) => m[rel];
  it('undefined without a reader', () => { expect(staleLocation('x')).toBeUndefined(); });
  it('flags status: done in brainstorm and in-progress', () => {
    expect(staleLocation('x', files({ 'ideas/brainstorm/x.md': '---\nstatus: done\n---\n' }))).toMatch(/ideas\/brainstorm\/x\.md/);
    expect(staleLocation('x', files({ 'ideas/in-progress/x.md': '---\r\nstatus: done\r\n---\r\n' }))).toMatch(/ideas\/in-progress\/x\.md/);
  });
  it('live statuses, missing files and body-only status are not stale', () => {
    expect(staleLocation('x', files({ 'ideas/brainstorm/x.md': '---\nstatus: idea\n---\n' }))).toBeUndefined();
    expect(staleLocation('x', files({}))).toBeUndefined();
    expect(staleLocation('x', files({ 'ideas/brainstorm/x.md': '---\nadded: 1\n---\nstatus: done\n' }))).toBeUndefined();
  });
  it('a file without front matter is not stale', () => {
    expect(staleLocation('x', files({ 'ideas/brainstorm/x.md': 'status: done' }))).toBeUndefined();
  });
});

describe('readClaims with a corrupt record', () => {
  const root = join(process.cwd(), '.scratch/stale-claim-corrupt-record/root');
  afterEach(() => { rmSync(root, { recursive: true, force: true }); vi.restoreAllMocks(); });
  const want = { slug: 'me', files: [], shared: ['package.json'], sim: false };
  const setup = (corrupt: string): void => {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(join(root, 'claims'), { recursive: true });
    writeFileSync(join(root, 'claims', 'package.json.json'), corrupt);
  };
  it('garbage timestamp stays held and warns once on stderr', () => {
    setup('{"key":"package.json","slug":"other","worktree":"/w","since":"garbage"}');
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const claims = readClaims(root, Date.now());
    expect(lockVerdict(want, claims).code).not.toBe(0);
    expect(err).toHaveBeenCalledTimes(1);
    expect(String(err.mock.calls[0]?.[0])).toMatch(/package\.json\.json/);
  });
  it('unparsable JSON stays held', () => {
    setup('{not json');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(lockVerdict(want, readClaims(root, Date.now())).code).not.toBe(0);
  });
  it('a good claim behaves as before and does not warn', () => {
    rmSync(root, { recursive: true, force: true });
    const now = Date.now();
    writeClaims(root, { slug: 'other', files: [], shared: ['package.json'], sim: false }, '/w', now);
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(lockVerdict(want, readClaims(root, now)).code).not.toBe(0);
    expect(err).not.toHaveBeenCalled();
  });
});
