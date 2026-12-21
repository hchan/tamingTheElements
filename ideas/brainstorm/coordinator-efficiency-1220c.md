---
status: idea
added: 2026-12-20
size: S
priority: medium
sim: no
---

# Coordinator efficiency follow-ups (2026-12-20 evening ticks)

Measured on 2026-12-20; each line is one S slice with a test that fails without it.

1. Merge-queue repo vitest runs the whole repo project (15+ min at Mac load1 ~20, merge lock breach x2, 32-40 min held). Run only the repo tests affected by the merged diff (gate:fast-style selection), full repo set stays in the hourly PC gate:commit.
2. `pc:gate tick` keeps listing builder jobs as "unknown" after their Mac-side check:pc/check:builder waiter was killed. Drop (or mark `orphaned`) a builder job whose local waiter pid is gone.
3. Important-tier timing runs: add a `--retries 0` option (or document `TTE_E2E_RETRIES=0`) for duration measurements; retries on timeout reds doubled lost time in the 4-worker run (1-1.9 min per failed try).
4. Builders branched from an integration branch run the repo e2e guards (e2e-raw-waits, touched-specs, e2e-nightly-set, e2e-durations-sync-src-tests) before editing, so inherited reds are named in their report (put this in the builder brief template).
