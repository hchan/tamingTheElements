/**
 * `pnpm pool:check --release-abandoned [--yes]`: releases claims that coord:show lists as abandoned (no live agent) and are safe to drop.
 * A slug is releasable when its newest claim is older than ABANDONED_MIN_AGE_MS and either its idea is done
 * or its worktree shows no activity (index/HEAD untouched) within that age. Dry-run unless `--yes`. Pure: all probes injected.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import type { Claim } from './pool-check';

export const ABANDONED_MIN_AGE_MS = 60 * 60_000;
export interface AbandonedLike { slug: string; reason: string }
export interface ReleaseVerdict { slug: string; release: boolean; why: string }

export interface ReleaseProbes {
  /** True when the slug's idea is shipped (ideas/done file or merge on main). */
  ideaDone: (slug: string) => boolean;
  /** Epoch ms of the newest activity in the claim's worktree, or undefined when the worktree is gone. */
  lastActivity: (worktree: string) => number | undefined;
  /** Whether the worktree path exists; defaults to existsSync. An existing path with undefined activity means the git probe failed. */
  worktreeExists?: (worktree: string) => boolean;
}

const minsAgo = (now: number, t: number): string => String(Math.floor((now - t) / 60_000));

export function releaseVerdicts(abandoned: readonly AbandonedLike[], claims: readonly Claim[], now: number, p: ReleaseProbes, minAgeMs = ABANDONED_MIN_AGE_MS): ReleaseVerdict[] {
  const slugs = [...new Set(abandoned.filter((a) => !a.reason.startsWith('sim claim held')).map((a) => a.slug))];
  return slugs.map((slug) => {
    const mine = claims.filter((c) => c.slug === slug);
    if (!mine.length) return { slug, release: false, why: 'no claim file' };
    const newest = Math.max(...mine.map((c) => c.since));
    if (now - newest < minAgeMs) return { slug, release: false, why: `claim only ${minsAgo(now, newest)} min old` };
    if (p.ideaDone(slug)) return { slug, release: true, why: 'idea done' };
    const exists = p.worktreeExists ?? existsSync;
    const failed = mine.find((c) => p.lastActivity(c.worktree) === undefined && exists(c.worktree));
    if (failed) return { slug, release: false, why: `kept: probe failed ${failed.worktree}` };
    const act = Math.max(0, ...mine.map((c) => p.lastActivity(c.worktree) ?? 0));
    if (now - act < minAgeMs) return { slug, release: false, why: `worktree active ${minsAgo(now, act)} min ago` };
    return { slug, release: true, why: act ? 'no worktree activity' : 'worktree gone' };
  });
}

/** Real activity probe: newest of the worktree's git index mtime and last commit time. */
export function worktreeActivity(worktree: string): number | undefined {
  try {
    const idx = execFileSync('git', ['-C', worktree, 'rev-parse', '--path-format=absolute', '--git-path', 'index'], { encoding: 'utf8' }).trim();
    const ct = Number(execFileSync('git', ['-C', worktree, 'log', '-1', '--format=%ct'], { encoding: 'utf8' }).trim()) * 1000;
    let m = 0;
    try { m = statSync(idx).mtimeMs; } catch { /* no index */ }
    return Math.max(m, Number.isFinite(ct) ? ct : 0);
  } catch { return undefined; }
}

export const releaseAbandonedLine = (v: ReleaseVerdict, apply: boolean): string =>
  `${v.why.startsWith('kept: probe failed') ? '!! ' : ''}${v.release ? (apply ? 'released' : 'would release') : 'kept'} ${v.slug}: ${v.why}`;
