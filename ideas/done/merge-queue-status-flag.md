---
status: done
added: 2026-11-30
---

# merge:queue --status <branch>

`mq-add.sh` returns before the serial runner merges, so the coordinator greps `~/claudetmp/mq-runner.log` by hand for the branch's rc line. `mq-add.ts --wait` blocks, but there is no read-only look at an already-queued branch.

Add `pnpm merge:queue --status <branch>`: read the runner log (and `mq.queue`), print the branch's latest result line with its meaning (0 merged, 4 conflict, 8 behind main, 9 conflict markers, skip, or "queued"/"unknown") and exit with the rc (1 for unknown, 125 for still queued). Pure parse function `latestResult(log, branch)` tested in tests/repo.
