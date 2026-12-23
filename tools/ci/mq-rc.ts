/**
 * The one return-code table for `merge:queue` and the serial runner log (tools/ci/mq-runner.ts). Each number has exactly one
 * meaning; `rcMeaning` (mq-wait-pure), the runner's resolve-brief reasons (mq-runner-pure) and the exit constants in
 * merge-queue.ts, merge-queue-pure.ts, mq-markers.ts and mq-runner-pure.ts all read from here. No imports: keep it a leaf.
 * mq-add.ts's own pre-queue refusals live below as MQ_ADD_* (64 and up, never overlapping this table; tests/repo/mq-add-rc-collision.test.ts).
 * Not covered: 124/125 (mq-wait-pure.ts).
 */
export const EXIT_MERGED = 0;
export const EXIT_USAGE_RC = 2;
/** Runner skipped the branch (0 ahead or missing). merge:queue's own gate-held timeout is EXIT_GATE_TIMEOUT. */
export const EXIT_NOT_RUN = 3;
export const EXIT_CONFLICT = 4;
/** Conflict markers: merge:queue returns it for a marker hit (merge reset or ideas-only union refused); the runner turns a clean rc into it when markers remain. */
export const EXIT_MARKERS = 5;
export const EXIT_MERGE_LOCKED = 6;
export const EXIT_NEW_RED = 7;
export const EXIT_STALE_FORK = 8;
export const EXIT_DELETED_TESTS = 9;
export const EXIT_INVALID_JSON = 10;
export const EXIT_HEAD_NOT_MAIN = 11;
export const EXIT_GATE_TIMEOUT = 12;
/** Refused before any merge: the PC gate is frozen and the merge is not `--fix` (only --fix merges land under a freeze). */
export const EXIT_PC_FROZEN = 13;
/** HEAD moved (another merge or commit landed) between our merge and a reset: nothing was reset; the merge may or may not be on main, check `git log`. */
export const EXIT_HEAD_MOVED = 14;
/** merge:queue threw after starting the merge: `git merge --abort` was tried; a merge commit that already landed is left alone. */
export const EXIT_THREW = 15;
/** Merged and kept: the cheap check is red but the same failure also exists on the parent (or only in untouched files). The branch IS on main. */
export const EXIT_MERGED_PREEXISTING_RED = 16;
/** Refused before any merge: the main checkout has uncommitted tracked changes (a reset or merge would destroy them). */
export const EXIT_DIRTY_MAIN = 17;
/** Refused before any merge: the diff adds ideas/brainstorm|in-progress/<slug>.md while ideas/done/<slug>.md exists (tests/repo/ideas-no-done-twin.test.ts would go red on main). 18 is also pool:check's battery floor, a different tool. */
export const EXIT_DONE_TWIN = 18;
/** Refused before any merge: the branch tip still has ideas/brainstorm/<slug>.md while the merge subject's WP id `(<slug>)` names that slug (run `pnpm idea:move <slug> done` on the branch). */
export const EXIT_IDEA_NOT_MOVED = 19;

/** Refused after the merge commit, before any check (main is reset to the pre-merge sha): the merge deleted or reverted content main already had that the branch's own diff did not (tools/ci/merge-queue-revert-guard.ts). */
export const EXIT_SILENT_REVERT = 20;

/** Refused after the merge commit and a green cheap check (main is reset to the pre-merge sha): the `tests/repo` vitest project has tests failing after the merge that pass on the pre-merge parent (merge-queue-pure.ts `newRepoReds`; run only when the diff touches tests/, docs/, ideas/, tools/ci or src/ test files). */
export const EXIT_NEW_REPO_RED = 21;

/** Refused before any merge: the branch was queued, then its tip (or a commit it contains) was recorded as reverted by the queue (mq-reverted-shas.ts); the mq-add check is repeated at merge time. */
export const EXIT_REVERTED_SHA = 22;

export interface RcEntry { code: number; name: string; meaning: string; why?: string }

/** Single source: `meaning` is the short word for `rcMeaning`; `why` (when set) makes the runner write a resolve brief for ready.md. */
export const RC_TABLE: readonly RcEntry[] = [
  { code: EXIT_MERGED, name: 'EXIT_MERGED', meaning: 'merged' },
  { code: EXIT_USAGE_RC, name: 'EXIT_USAGE_RC', meaning: 'usage error' },
  { code: EXIT_NOT_RUN, name: 'EXIT_NOT_RUN', meaning: 'skipped (0 ahead or missing)' },
  { code: EXIT_CONFLICT, name: 'EXIT_CONFLICT', meaning: 'conflict', why: 'merge aborted on conflicts' },
  { code: EXIT_MARKERS, name: 'EXIT_MARKERS', meaning: 'conflict markers', why: 'merge left conflict markers in the tree' },
  { code: EXIT_MERGE_LOCKED, name: 'EXIT_MERGE_LOCKED', meaning: 'merge lock held' },
  { code: EXIT_NEW_RED, name: 'EXIT_NEW_RED', meaning: 'new red (merge reverted)', why: 'merge reverted: cheap check went red only after the merge' },
  { code: EXIT_STALE_FORK, name: 'EXIT_STALE_FORK', meaning: 'behind main' },
  { code: EXIT_DELETED_TESTS, name: 'EXIT_DELETED_TESTS', meaning: 'deletes test files' },
  { code: EXIT_INVALID_JSON, name: 'EXIT_INVALID_JSON', meaning: 'invalid JSON (main reset)', why: 'merge reset: invalid JSON in a changed ledger' },
  { code: EXIT_HEAD_NOT_MAIN, name: 'EXIT_HEAD_NOT_MAIN', meaning: 'main checkout not on main' },
  { code: EXIT_GATE_TIMEOUT, name: 'EXIT_GATE_TIMEOUT', meaning: 'gate held main (timed out)' },
  { code: EXIT_PC_FROZEN, name: 'EXIT_PC_FROZEN', meaning: 'PC gate frozen (only --fix merges land)', why: 'merge refused: PC gate frozen and the row is not --fix (requeue with --fix or wait)' },
  { code: EXIT_HEAD_MOVED, name: 'EXIT_HEAD_MOVED', meaning: 'HEAD moved (no reset)', why: 'main HEAD moved during the merge, so nothing was reset; check git log and whether the branch landed' },
  { code: EXIT_THREW, name: 'EXIT_THREW', meaning: 'merge threw (aborted)', why: 'merge:queue threw mid-merge and aborted it; read the error in the runner log and requeue' },
  { code: EXIT_MERGED_PREEXISTING_RED, name: 'EXIT_MERGED_PREEXISTING_RED', meaning: 'merged (pre-existing red)' },
  { code: EXIT_DIRTY_MAIN, name: 'EXIT_DIRTY_MAIN', meaning: 'main checkout dirty (refused)' },
  { code: EXIT_DONE_TWIN, name: 'EXIT_DONE_TWIN', meaning: 'idea file duplicates an ideas/done slug (refused)', why: 'merge refused: the branch adds an idea file whose slug is already in ideas/done (delete the stub)' },
  { code: EXIT_IDEA_NOT_MOVED, name: 'EXIT_IDEA_NOT_MOVED', meaning: 'idea still in brainstorm (refused)', why: 'merge refused: the subject names a WP slug whose idea is still in ideas/brainstorm on the branch (run pnpm idea:move <slug> done)' },
  { code: EXIT_SILENT_REVERT, name: 'EXIT_SILENT_REVERT', meaning: 'silently reverts main (refused)', why: "merge refused and main reset: the merge would delete or revert content main already had that the branch did not change (merge current main into the branch and keep main's side)" },
  { code: EXIT_NEW_REPO_RED, name: 'EXIT_NEW_REPO_RED', meaning: 'new tests/repo red (merge reverted)', why: 'merge reverted: the tests/repo project has tests that fail after the merge but pass on the pre-merge main (fix the cross-test red: moved idea, split file, doc table)' },
  { code: EXIT_REVERTED_SHA, name: 'EXIT_REVERTED_SHA', meaning: 'contains a queue-reverted sha (refused)', why: 'merge refused: the branch tip or a commit it contains was reverted by the queue after it was queued (cherry-pick its own commits onto fresh main, or fix the red and commit)' },
];

export const rcEntry = (rc: number): RcEntry | undefined => RC_TABLE.find((e) => e.code === rc);

/**
 * mq-add.ts's own refusal codes (printed by mq-add itself, never in the runner log). 64 and up so none overlaps RC_TABLE (0-22)
 * or the wait codes 124/125; before 2026-11-30 they were 2-6 and clashed with the runner's conflict/markers/merge-lock codes.
 */
export const MQ_ADD_USAGE = 64;
export const MQ_ADD_HEAD_NOT_MAIN = 65;
export const MQ_ADD_IDENTICAL = 66;
export const MQ_ADD_IDEAS_CHECK = 67;
export const MQ_ADD_SCRATCH = 68;
export const MQ_ADD_NO_COMMITS = 69;
export const MQ_ADD_LINT = 70;
export const MQ_ADD_NOTE_ONLY = 71;
export const MQ_ADD_DUPLICATE = 72;
export const MQ_ADD_SLUG_MISMATCH = 73;

export const MQ_ADD_CODES: readonly { code: number; name: string }[] = [
  { code: MQ_ADD_USAGE, name: 'MQ_ADD_USAGE' },
  { code: MQ_ADD_HEAD_NOT_MAIN, name: 'MQ_ADD_HEAD_NOT_MAIN' },
  { code: MQ_ADD_IDENTICAL, name: 'MQ_ADD_IDENTICAL' },
  { code: MQ_ADD_IDEAS_CHECK, name: 'MQ_ADD_IDEAS_CHECK' },
  { code: MQ_ADD_SCRATCH, name: 'MQ_ADD_SCRATCH' },
  { code: MQ_ADD_NO_COMMITS, name: 'MQ_ADD_NO_COMMITS' },
  { code: MQ_ADD_LINT, name: 'MQ_ADD_LINT' },
  { code: MQ_ADD_NOTE_ONLY, name: 'MQ_ADD_NOTE_ONLY' },
  { code: MQ_ADD_DUPLICATE, name: 'MQ_ADD_DUPLICATE' },
  { code: MQ_ADD_SLUG_MISMATCH, name: 'MQ_ADD_SLUG_MISMATCH' },
];

/**
 * Gate-level codes outside the runner table (cpu-slot.ts owns 75 timeout and 76 cancelled). 77: the cpu-slot targeted fallback
 * passed while TTE_REQUIRE_FULL_GATE=1 (builder briefs; never merge:queue): NOT a full gate:commit, so never a pass.
 */
export const GATE_CPU_FALLBACK_NOT_FULL = 77;
export const GATE_CODES: readonly { code: number; name: string }[] = [
  { code: 75, name: 'EXIT_CPU_SLOT_TIMEOUT' },
  { code: 76, name: 'EXIT_CPU_SLOT_CANCELLED' },
  { code: GATE_CPU_FALLBACK_NOT_FULL, name: 'GATE_CPU_FALLBACK_NOT_FULL' },
];

/**
 * mq-add-guard.ts refusal codes, outside both blocks above. The stray-commit guard used 75 until 2026-12-19, which collided with
 * the cpu-slot timeout (GATE_CODES); it now exits 79. 74 stays MQ_ADD_STALE_BASE_RC (mq-add-stale-base.ts).
 */
export const MQ_ADD_CHECKS_REFUSED = 78;
export const MQ_ADD_STRAY_COMMITS = 79;
export const MQ_ADD_ROLLED_BACK_MERGE = 80;
export const MQ_ADD_SIM_DARK_BREACH = 81;
export const MQ_ADD_ORPHAN_SPEC = 82;
export const MQ_ADD_ROLLED_BACK_CARRY = 83;
// 84 is check:pc's (not mq-add's): a changed e2e spec has a stale `srcTests` row in e2e-durations.json (tools/ci/check-pc-srctests.ts, CHECK_PC_STALE_SRCTESTS); keep 84 free here.
export const MQ_ADD_TOUCHED_GUARDS = 85;
/** check:pc refuses before the PC submit when the branch carries rolled-back commits (tools/ci/base-contamination.ts). */
export const CHECK_PC_BASE_CONTAMINATED = 86;
/** `mq-add.sh <branch>` for a branch that already has a row in the runner queue file (tools/ci/mq-add-guard.ts dup mode). */
export const MQ_ADD_ALREADY_QUEUED = 87;
export const MQ_ADD_GUARD_CODES: readonly { code: number; name: string; meaning: string }[] = [
  { code: MQ_ADD_CHECKS_REFUSED, name: 'MQ_ADD_CHECKS_REFUSED', meaning: 'own checks refused (files outside the brief, lint or touched tests red)' },
  { code: MQ_ADD_STRAY_COMMITS, name: 'MQ_ADD_STRAY_COMMITS', meaning: 'stray commits from other work packages on the branch' },
  { code: MQ_ADD_ROLLED_BACK_MERGE, name: 'MQ_ADD_ROLLED_BACK_MERGE', meaning: 'branch carries a merge that merge:queue rolled back on main (tools/ci/rolled-back-merges.ts)' },
  { code: MQ_ADD_SIM_DARK_BREACH, name: 'MQ_ADD_SIM_DARK_BREACH', meaning: 'branch claimed with `pool:check --sim dark` touches goldens, balance baselines or SIM_VERSION (tools/ci/mq-add-sim-dark.ts)' },
  { code: MQ_ADD_ORPHAN_SPEC, name: 'MQ_ADD_ORPHAN_SPEC', meaning: 'branch adds an e2e spec no tools/ci/touched-specs.json rule reaches (tools/ci/mq-add-orphan-precheck.ts)' },
  { code: MQ_ADD_ROLLED_BACK_CARRY, name: 'MQ_ADD_ROLLED_BACK_CARRY', meaning: 'branch diff carries file content of a merge that merge:queue rolled back (tools/ci/mq-add-rolled-back-carry.ts)' },
  { code: MQ_ADD_TOUCHED_GUARDS, name: 'MQ_ADD_TOUCHED_GUARDS', meaning: 'a tests/repo guard mapped to the branch changed files is red (tools/ci/mq-add-guards-precheck.ts)' },
  { code: MQ_ADD_ALREADY_QUEUED, name: 'MQ_ADD_ALREADY_QUEUED', meaning: 'branch already has a row in the queue file (tools/ci/mq-add-guard.ts dup)' },
];
