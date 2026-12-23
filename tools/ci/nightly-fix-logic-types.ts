// Nightly fix loop, shared result and status types. Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import type { Tier } from './test-tiers';
import type { TestRef } from './nightly-status';

export type Outcome = 'fixed' | 'flaky' | 'p2-record' | 'needs-human' | 'unfixed';
export type FixState = 'fixed-pushed' | 'needs-human' | 'red-unfixed' | 'nothing-to-fix';
// nothing-to-fix: the nightly gave the loop no red to work on (not-run, stale, no unrecorded); blockers[0] is the nightly reason.

export interface Failure extends TestRef {
  readonly message: string;
  readonly tracePath: string;
}
export interface FailureResult {
  readonly file: string;
  readonly title: string;
  readonly outcome: Outcome;
  readonly rounds: number;
  readonly reason: string;
  /** Report-only context (optional so older statuses still read). */
  readonly tier?: Tier;
  readonly errorTail?: readonly string[];
}

export interface ChildResult {
  readonly code: number;
  readonly signal?: string | undefined;
  readonly timedOut?: boolean | undefined;
}

export interface FixStatus {
  readonly schema: 1;
  readonly state: FixState;
  readonly sha: string;
  readonly finishedAt: string;
  readonly pushed: boolean;
  readonly results: readonly FailureResult[];
  readonly blockers: readonly string[];
  /** Local branch holding unpushed fixes, when there are any. */
  readonly keptBranch?: string;
  /** Verify rounds on the merge commit (one entry per round). */
  readonly rounds?: readonly VerifyRound[];
  /** The verified merge commit M. */
  readonly mergeSha?: string;
  /** What reached origin/main (M); the morning headline prefers it over `sha`. */
  readonly pushedSha?: string;
  /** M was merged into local main (or already was). */
  readonly integrated?: boolean;
  /** Local branch holding M when integration was refused. */
  readonly mergedBranch?: string;
  /** Last lines of a failed gate:commit on the merge commit. */
  readonly gateTail?: readonly string[];
  /** Every failing vitest test line and location of that failed gate:commit (the tail keeps only the last lines); see nightly-gate-fails.ts. */
  readonly gateFails?: readonly string[];
  /** Last redacted output lines of a failed claude auth preflight (stdout and stderr). */
  readonly preflightTail?: readonly string[];
}

export interface VerifyRound {
  readonly round: number;
  readonly sha: string;
  readonly green: number;
  readonly total: number;
  readonly newReds: number;
  readonly gate: 'green' | 'red' | 'skipped';
}
