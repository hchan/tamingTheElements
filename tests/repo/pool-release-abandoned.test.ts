import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RELEASE_ABANDONED_HINT } from '../../tools/ci/coord-state';
import { ABANDONED_MIN_AGE_MS, releaseAbandonedLine, releaseVerdicts, type ReleaseProbes } from '../../tools/ci/pool-release-abandoned';
import type { Claim } from '../../tools/ci/pool-check';

const NOW = 10_000_000_000;
const MIN = 60_000;
const claim = (slug: string, ageMin: number, key = `slug:${slug}`): Claim => ({ slug, worktree: `/wt/${slug}`, since: NOW - ageMin * MIN, key });
const ab = (slug: string): { slug: string; reason: string } => ({ slug, reason: 'no running agent in live.md' });
const probes = (done: string[], act: Record<string, number | undefined>): ReleaseProbes => ({ ideaDone: (s) => done.includes(s), lastActivity: (w) => act[w] });

describe('pool:check --release-abandoned verdicts', () => {
  it('releases an old claim whose idea is done', () => {
    const v = releaseVerdicts([ab('a')], [claim('a', 90)], NOW, probes(['a'], {}));
    expect(v).toEqual([{ slug: 'a', release: true, why: 'idea done' }]);
  });
  it('keeps a claim younger than the safe age even when done', () => {
    const v = releaseVerdicts([ab('a')], [claim('a', 20)], NOW, probes(['a'], {}));
    expect(v[0]?.release).toBe(false);
    expect(ABANDONED_MIN_AGE_MS).toBe(60 * MIN);
  });
  it('keeps an old claim with recent worktree activity, releases when idle or gone', () => {
    const claims = [claim('a', 120), claim('b', 120), claim('c', 120)];
    const v = releaseVerdicts([ab('a'), ab('b'), ab('c')], claims, NOW, probes([], { '/wt/a': NOW - 5 * MIN, '/wt/b': NOW - 200 * MIN }));
    expect(v.map((x) => x.release)).toEqual([false, true, true]);
    expect(v[2]?.why).toBe('worktree gone');
  });
  it('uses the newest of a slug claims and never touches sim-overtime rows', () => {
    const claims = [claim('a', 120), claim('a', 10, 'sim')];
    expect(releaseVerdicts([ab('a')], claims, NOW, probes(['a'], {}))[0]?.release).toBe(false);
    expect(releaseVerdicts([{ slug: 'a', reason: 'sim claim held 9 h, over the limit' }], [claim('a', 500)], NOW, probes(['a'], {}))).toEqual([]);
  });
  it('dry run wording differs from applied wording and coord:show hints the command', () => {
    const v = { slug: 'a', release: true, why: 'idea done' };
    expect(releaseAbandonedLine(v, false)).toMatch(/^would release a/);
    expect(releaseAbandonedLine(v, true)).toMatch(/^released a/);
    expect(RELEASE_ABANDONED_HINT).toContain('pnpm pool:check --release-abandoned');
  });
  it('keeps and names a claim whose worktree exists but whose git probe failed; a missing path is released', () => {
    const dir = resolve('.scratch/pool-release-abandoned-probe-failure-kept/wt');
    mkdirSync(dir, { recursive: true });
    const existing: Claim = { slug: 'x', worktree: dir, since: NOW - 120 * MIN, key: 'slug:x' };
    const [kept] = releaseVerdicts([ab('x')], [existing], NOW, probes([], { [dir]: undefined }));
    expect(kept).toEqual({ slug: 'x', release: false, why: `kept: probe failed ${dir}` });
    expect(releaseAbandonedLine({ slug: 'x', release: false, why: kept?.why ?? '' }, true)).toContain('probe failed');
    const [gone] = releaseVerdicts([ab('y')], [claim('y', 120)], NOW, probes([], {}));
    expect(gone).toEqual({ slug: 'y', release: true, why: 'worktree gone' });
  });
});
