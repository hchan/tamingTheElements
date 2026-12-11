/**
 * Slot 23 target pick (owner 2026-12-11: the nightly must deploy at 23:00 too). Pure: no git, no clock, no files.
 * Order: tonight's precheck row, when it passed and the PC gate is green at that exact sha (today's rule), else the newest PC-green sha
 * (`lastGreenSha`) when it is on main, a strict descendant of origin/main, not already on origin and no older than STALE_TARGET_MAX_AGE_MS.
 * A red precheck for another sha blocks only that sha. The caller keeps the new-red verdict check and the fetch/ancestry/push tail.
 * Tests: tests/repo/push-slot-pick.test.ts.
 */
import type { PrecheckStatus } from './nightly-precheck';
import { STALE_TARGET_MAX_AGE_MS } from './nightly-push-history';

export interface PickInput {
  /** Tonight's precheck row, already filtered to tonight (undefined when none or a leftover of an earlier night). */
  readonly pre: PrecheckStatus | undefined;
  readonly pcState: string | null;
  /** PC gate verdict sha (pc-gate-status.sha). */
  readonly pcSha: string | null;
  readonly pcLastGreen: string | null;
  /** Epoch ms of the PC green (commit time of that sha is the proxy; the status keeps no green clock). Undefined when unknown. */
  readonly pcGreenFinishedAt: number | undefined;
  readonly now: number;
  /** True when `a` is an ancestor of (or equal to) `b`. */
  readonly isAncestor: (a: string, b: string) => boolean;
  /** Ref or sha of origin/main. */
  readonly originSha: string;
}
export type SlotPick = { sha: string; source: 'precheck' | 'pc-green' } | { blocker: string };

const short = (s: string): string => s.slice(0, 7);

export function pickSlot23Sha(i: PickInput): SlotPick {
  const { pre } = i;
  if (pre?.pass && i.pcState === 'pass' && i.pcSha === pre.sha) return { sha: pre.sha, source: 'precheck' };
  const why: string[] = [];
  if (pre && !pre.pass) why.push(`tonight's precheck gate:commit failed at ${short(pre.sha)}`);
  else if (pre) why.push(`PC gate is not green at ${short(pre.sha)} (state ${i.pcState ?? 'unknown'} at ${short(i.pcSha ?? 'none')})`);
  else why.push('no precheck row finished tonight');
  const g = i.pcLastGreen;
  if (!g) return { blocker: `${why.join('; ')}; no PC-green sha to fall back on` };
  const no = (r: string): SlotPick => ({ blocker: `${why.join('; ')}; PC green ${short(g)} ${r}` });
  if (pre && !pre.pass && pre.sha === g) return no('is the sha whose precheck failed');
  if (i.pcGreenFinishedAt === undefined) return no('has no known age');
  if (i.now - i.pcGreenFinishedAt > STALE_TARGET_MAX_AGE_MS) return no(`is older than ${String(STALE_TARGET_MAX_AGE_MS / 3_600_000)} h`);
  if (!i.isAncestor(g, 'main')) return no('is not on main');
  if (i.isAncestor(g, i.originSha)) return no('is already on origin');
  if (!i.isAncestor(i.originSha, g)) return no('is not a descendant of origin/main');
  return { sha: g, source: 'pc-green' };
}
