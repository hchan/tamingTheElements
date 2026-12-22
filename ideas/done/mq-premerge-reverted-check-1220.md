---
status: done
added: 2026-12-20
size: S
priority: medium
sim: no
class: process
---

# Merge-time check for reverted shas

Follow-up from mq-reverted-merge-reenters-1220: the reverted-sha refusal runs only at mq-add time, so a branch queued before a revert still merges. Add the same check in tools/ci/merge-queue.ts before merging, with its own rc. Also add a docs/REPO-MAP.md row for tools/ci/mq-reverted-shas.ts. Test: queue B, then revert A, then run the queue; B is refused.

## Outcome

merge:queue now repeats the reverted-sha refusal just before merging (`premergeRevertedRefusal` in tools/ci/mq-reverted-shas.ts) and returns the new rc 22 `EXIT_REVERTED_SHA` (tools/ci/mq-rc.ts, with a `why:`). Test: tests/repo/mq-premerge-reverted-check.test.ts (failed on the pre-change code).
