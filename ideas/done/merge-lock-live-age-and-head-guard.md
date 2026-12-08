---
status: done
added: 2026-11-30
---

# Merge lock live age and HEAD guard (B1 of the epic fix plan)

Fixes epic-review #1 (merge lock reclaimed after 30 min while a live run still holds it), #10 merge side (a throw mid-merge left MERGE_HEAD; no distinct rc for "merged with pre-existing red") and #11 (reset --hard on a moved or dirty main). Built in tools/ci/merge-queue.ts, merge-queue-pure.ts, mq-rc.ts; tests in tests/repo/merge-queue-{lock,safety}.test.ts and mq-rc-table.test.ts.

Known limit (accepted, no heartbeat): a live-pid merge lock IS still reclaimed by age after 4 h.

What changed: the merge lock goes stale after 4 h (MERGE_LOCK_MAX_AGE_MS, merge lock only; gate-locks DEFAULT_MAX_AGE_MS stays 30 min); every `reset --hard pre` re-reads HEAD and requires it to still be our merge commit on `pre` (resetIfOurs); main is refused when tracked files are dirty; a throw runs `merge --abort`. New rcs (older ones unchanged): 14 HEAD moved (no reset), 15 merge threw (aborted), 16 merged with pre-existing red (was 1), 17 dirty main (refused).

Follow-up (B5, mq-runner.ts and mq-add.ts, not touched here): the runner drops every row that is not rc 6 or 13, so rcs 14 and 15 drop the row after writing a resolve brief; B5 should keep the row for 15. rc 17 keeps the row (keepsRow, retry after 30 s). mq-add.sh in ~/claudetmp may map unknown rcs to failure; rc 16 means the branch IS on main.
