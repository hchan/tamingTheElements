---
status: done
added: 2026-12-02
---

# Unit tests for e2e-red-queue loadState/saveState (a corrupt state file silently drops queued reds)

## Problem
`loadState` and `saveState` in `tools/ci/e2e-red-queue.ts` had no unit tests. `loadState` wraps read and parse in a bare `catch` that returns `EMPTY`, so a torn or corrupt `e2e-red-queue.json` is indistinguishable from a missing file: nothing is logged, and the next `add` or `run` calls `saveState`, which overwrites the corrupt file with a queue that has lost every queued red (and the `lastSubmitAt` rate limit, so a second submit within the hour is possible).

## Proposed fix
Treat ENOENT as empty (silent) but any other failure (bad JSON, permission) as visible: write a line to stderr and keep a copy of the bad file (`e2e-red-queue.json.corrupt`) before it can be overwritten, or throw. `saveState` already writes a pid-suffixed temp file and renames, so it is atomic; no change needed there.

## Test
`tests/repo/e2e-red-queue-state.test.ts` (fixtures in a per-test dir under the repo `.scratch/`): round trip, missing file gives EMPTY, partial JSON fills defaults, saveState leaves no tmp file and creates the dir, a torn write leaves the previous state intact (atomic rename), and `it.fails` `// KNOWN-BUG:e2e-red-queue-corrupt-state-silent` asserting corrupt JSON is reported on stderr. Remove the `it.fails` marker when the fix lands.
