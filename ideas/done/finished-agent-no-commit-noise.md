---
status: done
added: 2026-12-01
sim: no
size: S
---

# coord:tick lists finished builders with 0 commits as nothing to merge

Problem: finished builders whose branch is 0 commits ahead of main still trigger merge checks and tick noise.

Evidence: mq-add skips 0-ahead branches (2026-11-29) but the tick still surfaces them as work.

Fix: coord:tick classifies a finished-agent worktree 0 commits ahead of main as "nothing to merge" on one summary line, with no merge check.

Test: coord-tick summary for a fixture worktree 0 ahead prints "nothing to merge"; with 1 commit ahead it does not.
