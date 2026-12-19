---
status: done
added: 2026-12-17
sim: no
size: S
priority: medium
---

# mq-add refuses a branch whose idea file is still in-progress

Evidence 2026-12-17: rc=19 rows and a missed `idea:move` (tsx not found in a fresh worktree, error buried) cost requeues. `~/claudetmp/mq-add.sh` (move the helper into tools/ci first) should check the branch diff for `ideas/in-progress/` or `ideas/brainstorm/` adds and refuse, link node_modules when empty, and print the non-test files the diff touches (gate needed or not). Test: a fixture branch with an in-progress idea is refused.
