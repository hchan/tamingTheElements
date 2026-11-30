---
status: done
added: 2026-11-29
sim: no
size: S
---

# mq-add.sh prints its result line from mq-runner.log

After `mq-add` queues a branch, the merge result only appears later in `mq-runner.log`, so builders and the coordinator tail the log by hand. Make `mq-add.sh` print the final result line for its own branch (merged, refused, or zero-ahead) taken from `mq-runner.log`, with a bounded wait and a distinct exit code when the wait ends without a result. Related: `mq-add-wait-for-merge`, `mq-add-ergonomics`, `mq-add-report-zero-ahead-loudly`.

## Findings: already shipped

Shipped as `mq-add --wait [--wait-min n]` (tools/ci/mq-add.ts, tools/ci/mq-wait-pure.ts): prints the branch's `mq: <branch> rc=<n>` line from mq-runner.log, exits with the runner rc, 124 on timeout. Verified 2026-11-29.
