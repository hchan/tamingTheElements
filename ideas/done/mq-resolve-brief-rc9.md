---
status: done
added: 2026-11-30
size: S
---

# merge-queue resolveBrief: handle rc 9

Goal: resolveBrief in the merge-queue code only covers rc 4, 7, 8; rc 9 (conflict markers after a merge, added by mq-runner-log-conflict-marker-grep) gets no resolve brief.
Files: the merge-queue code holding resolveBrief (tools/ci/; find with `git grep -n resolveBrief`) and its test.
Add an rc 9 case that writes a ready.md resolve brief naming the conflicted files.
Test: a unit test calling resolveBrief with rc 9 expecting a brief; fails before the change.
Acceptance: the test is green and rc 4, 7, 8 behaviour is unchanged.
