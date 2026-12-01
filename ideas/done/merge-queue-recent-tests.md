---
status: done
added: 2026-12-01
---

# Merge queue re-runs recently merged tests/repo files

Problem: per-merge checks only run tests affected by the branch diff. Two branches merged cleanly and together turned tests/repo/nightly-e2e-run-ledger.test.ts red on main; nobody saw it until a manual run, and the hourly PC gate:commit is often stale.

Proposed fix: after a merge in optimistic mode, `tools/ci/merge-queue-recent.ts` runs `vitest run --project repo` on the tests/repo test files added or changed by the last N first-parent merges (default 10, `MQ_RECENT_MERGES`), deduplicated, newest first, capped at 40 files and 60 s, through the cpu-slot queue. Warn only: the merge is already done, so a red prints `merge:queue: WARN recent merged tests red (merge kept, not reverted): FAIL ... file > test` and the result stays 0. No browser tests, nothing routed to the PC.

Test: tests/repo/merge-queue-recent-tests.test.ts (fake git history with two merges touching a.test.ts and b.test.ts selects both; non-tests ignored; cap honoured; red line names tests).
