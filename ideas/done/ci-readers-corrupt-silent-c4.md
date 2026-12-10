---
status: done
added: 2026-12-01
source: scout-c4-refill5 unread files
---

# CI readers: corrupt files read as all-clear (coord-queue-ready, run-ledger-verify-files)

Owner rule: a silent or skipped check counts as a red. Findings from reading both files in full:

- `tools/ci/run-ledger-verify-files.ts` `checkGateHistory`: a history row with no `jobId` or no `updatedAt` was dropped with no trace (valid JSON, so not counted torn). Now a skip line `N row(s) without jobId/updatedAt`.
- `checkStatus`: a status file with no `finishedAt` compared `'' < from` and was reported as "predates the ledger, skipped", hiding a truncated or damaged file. Now a mismatch `finishedAt missing`.
- `tools/ci/coord-queue-ready.ts` `gateState`: an unparseable `gate-result.json` gave `unknown`, the same as a missing file or a red gate. Now `corrupt`.
- Already handled, no change: `readObj` corrupt JSON gives a mismatch `json unreadable` (verify-files:62); torn jsonl lines are counted (verify-files:23-34); per-branch git failure lists `unreadable:` (queue-ready:43,56) and a whole-call failure prints `(unavailable)` (queue-ready:57).
- Left as is: `realQueueReadyIo.read` maps EACCES to absent like ENOENT; a missing queue file legitimately means empty, and an unreadable one only over-lists branches as ready, never hides one.

Closed 2026-12-09 (ideas-closeout-2026-12-09): done on main, evidence: commit 02ed48b90 (ci-readers-corrupt-silent-c4): corrupt, missing-finishedAt and row-skip cases in coord-queue-ready.ts and run-ledger-verify-files.ts.
