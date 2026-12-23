---
status: done
priority: high
class: process
added: 2026-12-23
---

# mq-add: cut the check phase to under 60 s per row

mq-add took 300-600 s per row before printing "queued". It only queues a row; the heavy checks belong to the merge and the PC gate.

## Files

tools/ci/mq-add.sh, tools/ci/mq-add-guard.ts, tools/ci/mq-add-tree-guards.ts, tests/repo/mq-add-fast-checks.test.ts

## Outcome

Profiled each mq-add step on a real branch (.scratch/mq-add-checks-fast-1223/before.txt, after.txt). The cost was the `guard` step's `rolledBackMergesIn` (tools/ci/rolled-back-merges.ts): it ran `cat-file` plus two `merge-base --is-ancestor` calls for each merge in main's reflog (7469 entries). It now reads the reflog once and intersects it with one `git rev-list main..<branch>` (same result: a merge in the branch and not in main is a member of main..branch). Every refusal code is unchanged.

Measured (guard step): before 188 s, after 1 s. Whole check phase (all steps, branch with 5 changed ts files): before about 225 s, after about 35 s (26 s of that is the branch's own touched tests). Test: tests/repo/mq-add-fast-checks.test.ts (fails on the old code: git calls grow with the reflog length); behaviour pinned by tests/repo/mq-rolled-back-merge-guard.test.ts.
