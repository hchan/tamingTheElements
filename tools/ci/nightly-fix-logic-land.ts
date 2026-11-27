// Nightly fix loop, push preconditions, verify loop and landing. Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import { parseResults, type KnownRed, type TestRef } from './nightly-status';
import { normalizePath, sameSpec, specPath } from './nightly-fix-logic-paths';
import { LAND_MARGIN_MS } from './nightly-fix-logic-schedule';
import { judgeFullRun, rerunStops, titlePassed } from './nightly-fix-logic-judge';
import type { ChildResult } from './nightly-fix-logic-types';

// ---- push ----
export interface PushInput {
  readonly hasCommits: boolean;
  /** origin/main (fetched) is an ancestor of the tested sha T, so T plus the fixes is a fast-forward (T need not be on origin/main). */
  readonly shaOnOrigin: boolean;
  readonly mergeOk: boolean;
  readonly forbidden: readonly string[];
  readonly markersClean: boolean;
  readonly gatePushOk: boolean;
  /** The latest FULL run on exactly the tree being pushed finished with no new reds (flaky and known-red do not count). */
  readonly rerunGreen: boolean;
  readonly originUnmoved: boolean;
  readonly noEnvOverride: boolean;
}
/** Every reason the push must not happen; empty means push (plain `git push origin HEAD:main`, never forced). */
export function pushBlockers(i: PushInput): string[] {
  const b: string[] = [];
  if (!i.hasCommits) b.push('nothing to push');
  if (!i.noEnvOverride) b.push('CI, TTE_E2E_LOCAL or TTE_ALLOW_MAC_E2E is set');
  if (!i.shaOnOrigin) b.push('origin/main is not an ancestor of the tested commit (diverged); no fast-forward push');
  if (!i.mergeOk) b.push('merge --no-ff into main failed');
  if (i.forbidden.length) b.push(`merged diff touches forbidden paths: ${i.forbidden.join(', ')}`);
  if (!i.markersClean) b.push('conflict markers found');
  if (!i.gatePushOk) b.push('gate:push failed');
  if (!i.rerunGreen) b.push('the latest full run on the pushed tree has new reds or did not finish');
  if (!i.originUnmoved) b.push('origin/main moved during the run');
  return b;
}

// ---- verify loop and landing (WP3: merge M into local main, push M) ----
export interface VerifyInput {
  /** The router child of the same-spec run on the merge commit. */
  readonly child: ChildResult;
  /** Parsed Playwright JSON of that run (undefined when none was written). */
  readonly json: unknown;
  /** The real reds the fix targets (green means every one of them passed). */
  readonly todo: readonly TestRef[];
  /** The failures of the 23:00 nightly (`st.failed`). */
  readonly baseline: readonly TestRef[];
  readonly known: readonly KnownRed[];
}
export interface VerifyVerdict {
  readonly ran: boolean;
  readonly green: boolean;
  readonly greenCount: number;
  readonly newReds: TestRef[];
}
/** Same-spec run on M_k: exit 0 alone is not green; every todo title must have passed (flaky is not green), and a red outside the baseline is new. */
export function verifyVerdict(i: VerifyInput): VerifyVerdict {
  const ran = !rerunStops(i.child) && i.json !== undefined && i.json !== null && typeof i.json === 'object';
  if (!ran) return { ran: false, green: false, greenCount: 0, newReds: [] };
  const greenCount = i.todo.filter((t) => titlePassed(i.json, t)).length;
  return { ran: true, green: i.todo.length > 0 && greenCount === i.todo.length, greenCount, newReds: judgeFullRun(parseResults(i.json), i.baseline, i.known).newReds };
}
/** D3: a diff that leaves the re-run spec files can break something else, so one full run on M precedes the landing. */
export function needsFullRun(changed: readonly string[], specs: readonly string[]): boolean {
  return changed.some((c) => !specs.some((s) => sameSpec(normalizePath(c), specPath(normalizePath(s)))));
}

export interface IntegrationInput {
  readonly msLeft: number;
  /** `worktree list` shows exactly one checkout of refs/heads/main and it is the repo. */
  readonly mainCheckedOutHere: boolean;
  readonly headIsMain: boolean;
  /** No tracked changes, no assume-unchanged or skip-worktree entries. */
  readonly trackedClean: boolean;
  /** Names of merge, cherry-pick, revert, bisect, rebase or index.lock states found. */
  readonly operationsInProgress: readonly string[];
  /** The tested commit T is main or an ancestor of it. */
  readonly testedIsAncestor: boolean;
  /** `merge-tree --write-tree` found no conflict (undefined: not asked, as when M is already in main). */
  readonly mergeTreeClean: boolean | undefined;
  readonly markersClean: boolean | undefined;
  readonly forbidden: readonly string[];
  /** None of BLOCKING_ENV (CI, TTE_E2E_LOCAL, TTE_ALLOW_MAC_E2E) is set; only an explicit false refuses (callers must pass it). */
  readonly noEnvOverride?: boolean;
}
/** Every reason not to touch the main checkout; empty means merge M into main. */
export function integrationRefusals(i: IntegrationInput): string[] {
  const b: string[] = [];
  if (i.noEnvOverride === false) b.push('CI, TTE_E2E_LOCAL or TTE_ALLOW_MAC_E2E is set; not integrating into main');
  if (i.msLeft < LAND_MARGIN_MS) b.push('not enough time left to integrate into main');
  if (!i.mainCheckedOutHere) b.push('main is not checked out exactly once, in the repo checkout');
  if (!i.headIsMain) b.push('the repo checkout is not on main');
  if (!i.trackedClean) b.push('main has uncommitted tracked changes');
  if (i.operationsInProgress.length) b.push(`git operation in progress: ${i.operationsInProgress.join(', ')}`);
  if (!i.testedIsAncestor) b.push('the tested commit is not an ancestor of main (history changed)');
  if (i.mergeTreeClean === false) b.push('merging into main would conflict');
  if (i.markersClean === false) b.push('conflict markers in the merged tree');
  if (i.forbidden.length) b.push(`merged diff touches forbidden paths: ${i.forbidden.join(', ')}`);
  return b;
}

export interface LandInput {
  /** The sha to push is full hex (40 or 64). */
  readonly shaIsHex: boolean;
  readonly noEnvOverride: boolean;
  readonly beforeDeadline: boolean;
  readonly sameSpecsGreen: boolean;
  readonly gateCommitOk: boolean;
  /** The full run on M had no new reds, or none was needed. */
  readonly collateralOk: boolean;
  readonly mergeOk: boolean;
  /** M is an ancestor of local main. */
  readonly integrated: boolean;
  /** origin/main (fetched) is an ancestor of M. */
  readonly originIsAncestor: boolean;
  readonly hasCommits: boolean;
}
/** Every reason the push of M must not happen; empty means `git push origin <M>:main` (plain, never forced). */
export function landBlockers(i: LandInput): string[] {
  const b: string[] = [];
  if (!i.shaIsHex) b.push('the merge commit sha is not full hex; no push');
  if (!i.noEnvOverride) b.push('CI, TTE_E2E_LOCAL or TTE_ALLOW_MAC_E2E is set');
  if (!i.beforeDeadline) b.push('hard stop reached before the push');
  if (!i.mergeOk) b.push('merge --no-ff of the fixes failed');
  if (!i.sameSpecsGreen) b.push('the same-spec run on the merged commit is not green');
  if (!i.gateCommitOk) b.push('gate:commit failed on the merged commit');
  if (!i.collateralOk) b.push('the full run on the merged commit has new reds');
  if (!i.integrated) b.push('the merged commit is not in local main (integration refused)');
  if (!i.originIsAncestor) b.push('origin/main diverged from the merged commit; not pushed, never forced');
  if (!i.hasCommits) b.push('nothing to push');
  return b;
}

/** Local branch that keeps M (`nightly-fix-merged/<date>`) or the fixes (prefix `nightly-fix-kept`), then `-2` .. `-19`; undefined when all are taken. */
export function mergedBranchName(date: string, exists: (name: string) => boolean, prefix = 'nightly-fix-merged'): string | undefined {
  const base = `${prefix}/${date}`;
  if (!exists(base)) return base;
  for (let n = 2; n < 20; n++) if (!exists(`${base}-${String(n)}`)) return `${base}-${String(n)}`;
  return undefined;
}
