---
status: done
added: 2026-11-30
sim: no
size: S
---

# merge-queue runner logs the conflict-marker grep result

Problem: the runner's log line `mq: <branch> rc=N` says nothing about the post-merge check `git grep -nE '^(<<<<<<<|>>>>>>>) '` that CLAUDE.md requires after every merge.

Change: the runner runs that grep after each merge and appends `markers=0` or `markers=N` (with the first file:line) to the log line; a non-zero count makes the rc non-zero. Related: [mq-add-print-runner-rc](../brainstorm/mq-add-print-runner-rc.md). Acceptance: a test with a fixture file holding markers expects `markers=1`.
