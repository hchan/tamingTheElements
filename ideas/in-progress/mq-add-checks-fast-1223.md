---
status: in-progress
priority: high
class: process
added: 2026-12-23
---

# mq-add: cut the check phase to under 60 s per row

mq-add took 300-600 s per row before printing "queued". It only queues a row; the heavy checks belong to the merge and the PC gate.

## Files

tools/ci/mq-add.sh, tools/ci/mq-add-guard.ts, tools/ci/mq-add-tree-guards.ts, tests/repo/mq-add-fast-checks.test.ts
