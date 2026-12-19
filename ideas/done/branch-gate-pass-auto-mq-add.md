---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---

# Queue a branch for merge when its PC gate passes

A `check:builder --pc-only` gate that passes still needs the coordinator to `gpu:fetch` the verdict and run `mq-add` by hand, which costs a tick per gate (2026-12-19: rc124 gate 3674fe and batch gate 3824ee both waited a tick). Let `check:builder --pc-only` take an optional `--mq-subject "<Merge ... (<WP id>)>"` and record it with the job; when the collector sees that job end `ok`, it queues the branch at the front of the merge queue (a gate-backed fix should not wait behind 100 rows). A red or `error` result queues nothing and prints the failing file:line as today. Files: `tools/ci/check-builder*.ts`, `tools/ci/pc-gate-collect.ts`, a test in `tests/repo/` that fails without it.
