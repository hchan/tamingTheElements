---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
class: chore
---
# mq-add: refuse a branch that is already queued

On 2026-12-23 a builder and the coordinator both ran `mq-add` for `worktree-agent-afedf1728f59e0bff`, so `~/claudetmp/mq.queue` held two rows for one branch with different subjects. Make `tools/ci/mq-add.sh` refuse (or no-op with a clear line) when the branch is already a row, with a new exit code from `tools/ci/mq-rc.ts` (next free, 87) and a test in `tests/repo/` that fails without it.

## Outcome

mq-add.sh refuses an already-queued branch with `mq-add: <branch> is already queued (row N, subject: ...)` and exit 87 (`MQ_ADD_ALREADY_QUEUED` in tools/ci/mq-rc.ts; was exit 4 with a different line). Test: tests/repo/mq-add-already-queued.test.ts.
