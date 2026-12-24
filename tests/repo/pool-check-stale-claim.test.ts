import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAIN_CHECKOUT_CLAIM_MAX_MS, MERGED_CLAIM_GRACE_MS, staleClaimReason, type StaleClaimProbe } from '../../tools/ci/pool-check-next';
import { lockVerdict, readClaims, releaseStaleClaims, staleLocation, staleProbe, writeClaims } from '../../tools/ci/pool-check';
import { scanProcCwds, type ProcCwd } from '../../tools/ci/pool-live-builders';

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
  it('a merged branch whose worktree is in use keeps its claim; in use does not excuse the other reasons', () => {
    const p = probe({ mergedIntoMain: () => true, inUse: () => true });
    expect(staleClaimReason(c('/w/a', MERGED_CLAIM_GRACE_MS + 1), p, NOW)).toBeUndefined();
    expect(staleClaimReason(c('/w/a', 0), probe({ exists: () => false, inUse: () => true }), NOW)).toBe('worktree path missing');
    expect(staleClaimReason(c(MAIN, MAIN_CHECKOUT_CLAIM_MAX_MS + 1), p, NOW)).toMatch(/main checkout/);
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

describe('staleProbe: a merged-looking worktree that is still in use (real git, injected process scan)', () => {
  const scratch = resolve(import.meta.dirname, '../../.scratch');
  const dirs: string[] = [];
  afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, env, encoding: 'utf8', timeout: 60_000 });
  const AGE = MERGED_CLAIM_GRACE_MS + 1;

  /** Repo with one builder worktree at main's HEAD (nothing committed yet) holding a claim older than the grace. */
  function setup() {
    mkdirSync(scratch, { recursive: true });
    const repo = mkdtempSync(join(scratch, 'stale-inuse-'));
    dirs.push(repo);
    git(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, '.gitignore'), '.claude/\n.scratch/\n');
    writeFileSync(join(repo, 'a.txt'), '1');
    git(repo, 'add', '.');
    git(repo, 'commit', '-qm', 'one');
    const wt = join(repo, '.claude/worktrees/builder');
    git(repo, 'worktree', 'add', '-q', '-b', 'builder', wt);
    const locks = join(repo, '.claude/locks');
    writeClaims(locks, { slug: 'me', files: [], shared: [], sim: false }, wt, NOW - AGE);
    return { wt, locks, common: join(repo, '.git'), run: (a: string[]) => git(repo, ...a) };
  }
  type Setup = ReturnType<typeof setup>;
  const release = (s: Setup, scan: () => ProcCwd[] | undefined, run = s.run): string[] => releaseStaleClaims(s.locks, staleProbe(s.common, run, scan), NOW);
  const idle = (): ProcCwd[] => [{ pid: 1, cwd: '/elsewhere' }];
  const held = (s: Setup): number => readClaims(s.locks, NOW).size;
  const RELEASED = ['released stale claim me: branch merged into main, no commits ahead'];

  it('releases a clean, idle, merged worktree; ignored files do not count as work', () => {
    const s = setup();
    mkdirSync(join(s.wt, '.scratch'));
    writeFileSync(join(s.wt, '.scratch/notes'), 'x');
    expect(release(s, idle)).toEqual(RELEASED);
    expect(held(s)).toBe(0);
  });
  it('keeps the claim while a process has its cwd inside the worktree', () => {
    const s = setup();
    expect(release(s, () => [{ pid: 7, cwd: join(s.wt, 'tools') }])).toEqual([]);
    expect(held(s)).toBe(1);
  });
  it('keeps the claim of a worktree with a modified tracked file', () => {
    const s = setup();
    writeFileSync(join(s.wt, 'a.txt'), '2');
    expect(release(s, idle)).toEqual([]);
  });
  it('keeps the claim of a worktree with only an untracked file, even when git config hides untracked files', () => {
    const s = setup();
    s.run(['config', 'status.showUntrackedFiles', 'no']);
    writeFileSync(join(s.wt, 'new.test.ts'), 'x');
    expect(release(s, idle)).toEqual([]);
  });
  it('keeps the claim when either probe fails', () => {
    const s = setup();
    const boom = (): never => { throw new Error('boom'); };
    expect(release(s, () => undefined)).toEqual([]);
    expect(release(s, boom)).toEqual([]);
    expect(release(s, idle, (a) => (a.includes('status') ? boom() : s.run(a)))).toEqual([]);
    expect(held(s)).toBe(1);
  });
  it('scans processes once per pass, however many worktrees are merged', () => {
    const s = setup();
    const other = join(s.wt, '../other');
    s.run(['worktree', 'add', '-q', '-b', 'other', other]);
    writeClaims(s.locks, { slug: 'two', files: [], shared: [], sim: false }, other, NOW - AGE);
    let scans = 0;
    expect(release(s, () => { scans++; return idle(); })).toHaveLength(2);
    expect(scans).toBe(1);
  });
});

describe('scanProcCwds', () => {
  const here = process.cwd();
  const fail = (over: { status: number | null; stdout?: string }) => (): string => { throw Object.assign(new Error('exit'), over); };
  it('parses a listing, and keeps it when lsof exits non-zero with a warning', () => {
    const want = [{ pid: 5, cwd: here }];
    expect(scanProcCwds(() => `p5\nn${here}\n`)).toEqual(want);
    expect(scanProcCwds(fail({ status: 1, stdout: `p5\nn${here}\n` }))).toEqual(want);
  });
  it('is undefined (unknown, not "no processes") when lsof is missing, killed, or lists nothing', () => {
    expect(scanProcCwds(fail({ status: null, stdout: `p5\nn${here}\n` }))).toBeUndefined();
    expect(scanProcCwds(fail({ status: 1 }))).toBeUndefined();
    expect(scanProcCwds(() => '')).toBeUndefined();
  });
});
