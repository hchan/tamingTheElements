---
status: done
added: 2026-11-30
---

# gate:commit reruns a lone red test file once

## Problem

In the full `gate:commit`, one load-dependent red test file (for example tests/repo/disk-guard-prune-tier1.test.ts:58, red in three unrelated builders' gates, 4/4 green alone) fails the whole gate.

## Proposed fix

When the vitest `test` step fails in exactly 1-2 test files, rerun only those files once. Pass: the gate passes, prints `FLAKY (passed on rerun): <file>` and appends the file to gitignored `.scratch/gate-flaky.log`. Fail: fail as before. Never for 3+ files or lint/typecheck/build; `TTE_GATE_NO_RERUN=1` disables. Decision is pure in tools/ci/gate-rerun.ts; hook in runT1Steps (tools/ci/gate.ts) via rerunLoneRed (tools/ci/gate-steps.ts).

## Test

tests/repo/gate-rerun.test.ts (parse, 1-2 file rerun, 3+ and other-step refusals, env switch); mutation: MAX_RERUN_FILES 2 -> 3 turns it red.
