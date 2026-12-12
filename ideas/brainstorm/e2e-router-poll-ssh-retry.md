---
status: idea
added: 2026-12-11
sim: no
size: S
priority: high
---

# e2e router: post-submit poll and job upload tolerate a transient ssh connect failure

Problem (measured 2026-12-11): an `e2e:smoke` run passed the caps check (see [e2e-router-ssh-connect-retry](../done/e2e-router-ssh-connect-retry.md)), submitted a job, then exited 94 "PC unreachable (ssh failed)" because the post-submit wait poll lost ssh once.

Fix: in `tools/gpu-queue/client.ts`, route the `ask` calls (used by `pollLoop`, `ahead`, `jobState`, `laneStatus`, `cancel`) and the `submitRaw` upload through `retryConnect` with `isTransientConnect` (tools/ci/ssh-retry.ts). Refused, denied and resolve errors stay final and fast. Exit codes unchanged.

Test: tests/repo/e2e-router-poll-ssh-retry.test.ts (injected sleep).
