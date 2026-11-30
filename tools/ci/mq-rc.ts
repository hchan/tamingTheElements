/**
 * The one return-code table for `merge:queue` and the serial runner log (tools/ci/mq-runner.ts). Each number has exactly one
 * meaning; `rcMeaning` (mq-wait-pure), the runner's resolve-brief reasons (mq-runner-pure) and the exit constants in
 * merge-queue.ts, merge-queue-pure.ts, mq-markers.ts and mq-runner-pure.ts all read from here. No imports: keep it a leaf.
 * Not covered: mq-add.ts's own pre-queue refusals (EXIT_SCRATCH 2, EXIT_NO_COMMITS 3, EXIT_LINT 4, EXIT_NOTE_ONLY 5, EXIT_DUPLICATE 6
 * overlap 2-6 by number but are printed by mq-add itself, never read from the runner log; 64+ are its own too) and 124/125 (mq-wait-pure.ts).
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
];

export const rcEntry = (rc: number): RcEntry | undefined => RC_TABLE.find((e) => e.code === rc);
