---
status: done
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

## Outcome (item 1)

Done: `repoTestSelection` in tools/ci/merge-queue-repo-guard.ts picks gate:fast's always-run PIN_TESTS (plus the module guard) and the tests that mention a changed path (the cheap check's selector); merge-queue passes that file list to the post-merge repo vitest (baseline and clean re-run too). Full project fallback for gate-fast, selector, vitest config, package.json, lockfile changes or a throwing selection. Test: tests/repo/merge-queue-repo-selection-1220c.test.ts. Items 2-4 remain open.

## Outcome (item 2)

Done: a dead recorded waiter pid was already marked orphaned (earlier slice). Added the pid-less case: pure `orphanReason` in tools/ci/pc-gate-orphan.ts (injected pid-alive; `ORPHAN_AGE_MIN` = 180) marks a row with no waiter pid orphaned when its PC state is `unknown` and it is at least 180 min old; `builderJobLines` prints one line when it is marked, then drops it. The PC job is never cancelled or touched. Test: tests/repo/pc-gate-tick-pending-builders.test.ts (failed before the wiring: the old-unknown row printed `unknown`, not `orphaned`). Items 3-4 remain open.

## Outcome (item 3)

Done: router flag `--retries <0-3>` (parsed in tools/ci/e2e-route-args.ts, applied in tools/ci/e2e-route-remote.ts buildSpec) overrides the PC short and full lane `TTE_E2E_RETRIES` for one run; default stays 1. Test: tests/repo/e2e-route-retries-flag.test.ts. Documented in docs/TESTING.md. Item 4 done: the wp-implementer agent file runs the four e2e guards before editing (also from an integration branch) and names inherited reds; its wait-until wording now matches the Long runs line. Test: tests/repo/wp-implementer-inherited-red.test.ts.
