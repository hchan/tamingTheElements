/** Launch pacing for `pool:check --claim` (pacingVerdict and its PACING_* constants), split out of pool-check.ts. */
import { loadavg } from 'node:os';
import type { Claim } from './pool-check';

/** `--claim` refused by launch pacing (peak-load guard): wait and retry; 15 is `--disk`, 18 the battery floor. */
export const EXIT_PACING = 19;
/** Minimum gap since another builder's claim, and the most other claims allowed inside the window. */
export const PACING_GAP_MS = 5 * 60_000;
export const PACING_WINDOW_MS = 10 * 60_000;
export const PACING_MAX_IN_WINDOW = 2;
/** A claim dated up to this far ahead of `now` (wall clock stepped back) counts as brand new; further ahead is a bad record and is ignored. */
export const PACING_SKEW_MS = 5 * 60_000;
/** Mac load1 below this relaxes pacing to the low-load gap and window cap; at or above it (or unknown) the strict constants apply. */
export const PACING_LOW_LOAD = 20;
export const PACING_GAP_LOW_LOAD_MS = 30_000;
export const PACING_MAX_IN_WINDOW_LOW_LOAD = 5;

/**
 * Pure launch pacing: only the `slug:<slug>` claims of OTHER slugs count (the slug's own re-claim is never paced).
 * Refuses when the newest is under PACING_GAP_MS old, or PACING_MAX_IN_WINDOW or more were made within PACING_WINDOW_MS.
 * With `load1` defined and below PACING_LOW_LOAD the relaxed PACING_GAP_LOW_LOAD_MS / PACING_MAX_IN_WINDOW_LOW_LOAD apply.
 * A claim dated up to PACING_SKEW_MS in the future (clock stepped back) counts as age 0; one dated further ahead (bad record) is ignored, like a corrupt one. `now` is injected. A claim released by merge:queue drops out of the history (claim files are the only record).
 */
export function pacingVerdict(slug: string, claims: ReadonlyMap<string, Claim>, now: number, load1?: number): { code: number; busy?: string } {
  // A slug that already has a recent claim is a re-claim, not a new launch: never refused, never waits (a launch burst must not starve its own builders).
  if (recentOwnClaim(slug, claims, now) !== undefined) return { code: 0 };
  const low = load1 !== undefined && load1 < PACING_LOW_LOAD;
  const gapMs = low ? PACING_GAP_LOW_LOAD_MS : PACING_GAP_MS;
  const maxIn = low ? PACING_MAX_IN_WINDOW_LOW_LOAD : PACING_MAX_IN_WINDOW;
  const ages = [...claims.values()].filter((c) => c.key?.startsWith('slug:') && c.slug !== slug).map((c) => now - c.since).filter((a) => a >= -PACING_SKEW_MS && a < PACING_WINDOW_MS).map((a) => Math.max(0, a)).sort((a, b) => a - b);
  const mins = (ms: number): string => String(Math.max(0, Math.ceil(ms / 60_000)));
  if (ages.length && (ages[0] as number) < gapMs) return { code: EXIT_PACING, busy: `launch pacing: another claim is only ${String(Math.floor((ages[0] as number) / 60_000))} min old, retry in ${mins(gapMs - (ages[0] as number))} min` };
  if (ages.length >= maxIn) return { code: EXIT_PACING, busy: `launch pacing: ${String(ages.length)} claims in the last 10 min, retry in ${mins(PACING_WINDOW_MS - (ages[maxIn - 1] as number))} min` };
  return { code: 0 };
}

/** True when the `slug:<slug>` claim is already held by `worktree`: a re-claim by the same builder is not a new launch and is never paced. */
export const heldByWorktree = (slug: string, claims: ReadonlyMap<string, Claim>, worktree: string): boolean => claims.get(`slug:${slug}`)?.worktree === worktree;

/** The `slug:<slug>` claim when it is younger than PACING_WINDOW_MS (any worktree), else undefined. */
export function recentOwnClaim(slug: string, claims: ReadonlyMap<string, Claim>, now: number): Claim | undefined {
  const c = claims.get(`slug:${slug}`);
  return c && slug !== '' && now - c.since < PACING_WINDOW_MS ? c : undefined;
}

/** Host load1 for pacing; `TTE_POOL_LOAD1` (a number) overrides it so tests do not depend on the machine's live load. */
export function pacingLoad1(env: NodeJS.ProcessEnv = process.env, live: () => number | undefined = () => loadavg()[0]): number | undefined {
  const raw = env['TTE_POOL_LOAD1'];
  const n = raw === undefined || raw.trim() === '' ? NaN : Number(raw);
  return Number.isFinite(n) ? n : live();
}
