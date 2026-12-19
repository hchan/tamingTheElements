---
status: in-progress
added: 2026-12-19
priority: high
size: S
sim: no
---

# Builder-gate collector sees worktree jobs

Evidence (coordinator, 2026-12-19): `.git/tte-gate/builder-gates.jsonl` has 29 rows, only 1 `collected:true`.
`tools/ci/builder-gate-collect.ts` runs from the main checkout; the gpu-queue owner is derived from the checkout
basename (`tools/gpu-queue/client.ts` `ownerId`), so jobs submitted by `check-builder.ts --pc-only` inside
`.claude/worktrees/agent-X` are listed under `agent-X-<hash>` and `queue.state(id)` from main returns `missing`.
`collectBuilderGates` skipped every non-final row silently. Four such jobs (e.g. raw-20261219-201626-unit-eef839)
were `cancelled` and nobody was told. A silent check is a red.

Fix: the ledger row records the submitting owner; the collector builds the queue for that owner (old rows derive it from
the `worktree-<name>` branch). A cancelled or lost job prints `CANCELLED`/`LOST <branch> <job>` and is collected; a row
still `missing` after 3 h prints one `MISSING <branch> <job> (resubmit)` line and is collected.
