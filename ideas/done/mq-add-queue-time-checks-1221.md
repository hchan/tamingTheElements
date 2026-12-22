---
status: done
added: 2026-12-21
priority: high
sim: no
size: S
class: process
---

# mq-add refuses idea-state mistakes at add time, and gets --replace

Evidence 2026-12-21: several merge-queue rows failed only after waiting up to an hour in a 59-row queue, on problems checkable in seconds: rc=19 (the subject's `(slug)` idea still in ideas/brainstorm/ on the branch: e2e-30min-trim-keyboard-1221, e2e-30min-trim-arcade-defence-1221) and rc=7 (an ideas/done file with `status: in-progress`: e2e-30min-trim-combo-anchor-1221). Also mq-add refuses an already-queued branch, so a queued row's subject cannot be corrected without waiting for it to fail.

Goal: mq-add refuses with the merge queue's own rc (19, 7) and a hint, and `--replace` rewrites a queued row's subject in place.

## Files

tools/ci/mq-add-queue-checks.ts, tools/ci/mq-add.sh, tests/repo/mq-add-queue-checks.test.ts

Test: tests/repo/mq-add-queue-checks.test.ts (temp git repo and queue file).

## Outcome

Done. tools/ci/mq-add-queue-checks.ts (modes `ideas` and `replace`) is called from tools/ci/mq-add.sh: rc=19 when the subject (slug) idea is still in ideas/brainstorm/ on the branch, rc=7 when a changed ideas/done file has status other than done, and `--replace` rewrites a queued row subject in place (atomic rename, refuses the in-flight head row). Tests: tests/repo/mq-add-queue-checks.test.ts (with tests/repo/mq-add-codes-contiguous.test.ts still green; no RC_TABLE change).
