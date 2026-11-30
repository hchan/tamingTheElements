---
status: done
added: 2026-11-29
---

# Nightly fix: `claude failed (exit 1)` still has no named cause

Goal: the nightly of 2026-11-28 (red at 3131139, 15 reds) ended `blocked: claude failed (exit 1); stopping, nothing is recorded` in `~/Library/Logs/dev.tte.nightly-e2e-collect.log`, and the 2026-11-29 run (c4cabb0) ended `NOT PUSHED: could not prepare the fix worktree` with no reason. Diagnosis from `tools/ci/nightly-fix*.ts`: (1) the retry-once, the `nightly-fix-claude-fail-N.txt` dump and `claudeFailureWhy` (nightly-fix-attempt.ts, nightly-fix-claude-diag.ts) landed on 2026-11-28/29, after the 11-28 night, so that failure's stderr was never kept and its cause is unknown (no dump file exists in the tte-gate dir); (2) the bare prep blocker in `nightly-fix-status.json` was written before commit a0434f962 (full prep text in status and log), so the next prep failure should show its reason, but nothing proves that by day. Change: run `pnpm nightly:claude-check` (tools/ci/nightly-claude-check.ts) and `pnpm nightly:fix --dry-run` from the 02:00 collect job before the fix step, and when either fails write its one-line reason into the status blockers and the log; on `claude failed (exit N)` with empty stderr, append `claude --version`, the resolved path and which auth env vars are set (names only, never values).
Files: tools/ci/nightly-fix-attempt.ts, tools/ci/nightly-fix-claude-diag.ts, tools/ci/nightly-claude-check.ts, tools/ci/nightly-fix-prep.ts, tests/repo or tools/ci/nightly-fix-claude-failure.test.ts (existing tests to extend).
Tests: a vitest that fakes a `claude` run with exit 1 and empty stderr and fails without the change unless the blocker text carries version, path and env-var names; a second one that a failed pre-step check lands in the blockers.
Acceptance: the next failed night's status and log name the cause in one line; the test fails on the old code. Sim: no.

## Done 2026-11-29

Built: `claudeExitDiag` now appends `claude <version> at <path>; auth env set: <names>` when stderr is empty (names only). The failed-preflight blocker already lands in status (tests/repo/nightly-fix-claude-auth.test.ts). Not built: running `nightly:claude-check` and `nightly:fix --dry-run` from the 02:00 collect job (launchd wiring, follow-up).
