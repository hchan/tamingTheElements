---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---

# pool:check prints the mq-add line for done-but-unmerged branches

`pool:check` exit 10 says "done on unmerged branch X (awaiting merge)" but never which row to queue. Print the exact `sh ~/claudetmp/mq-add.sh <branch> "Merge ... (<slug>)"` line, and flag a branch that is not in the queue file. Test in tests/repo.

## Outcome

Done. `tools/ci/pool-check-mq-next.ts` prints the `next: sh ~/claudetmp/mq-add.sh <branch> "Merge <title> (<slug>)"` line on stderr after the exit-10 JSON when the reason is "awaiting merge", with ` (not queued)` when the branch is absent from the queue (`TTE_MQ_QUEUE`). Test: `tests/repo/pool-check-mq-add-next.test.ts`. The `--next` held-done line is unchanged (not extended).
