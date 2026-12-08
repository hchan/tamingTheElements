---
status: done
added: 2026-12-02
---

# Test the gate's lone-red rerun (`rerunLoneRed`)

## Problem

`rerunLoneRed` (tools/ci/gate-steps.ts) decides whether a red `test` step is a flake (passes when its 1-2 failing files are rerun) or a real failure. Only its pure helper `rerunCandidates` has a test; the wrapper that spawns the rerun, logs FLAKY and flips the step to green has none. A regression there (a second failure treated as green) would hide real reds from the gate silently.

## Proposed fix

Add tests/repo/gate-steps-rerun-lone-red.test.ts with `node:child_process` `spawnSync` mocked as the fake runner (no source change; gate.ts is frozen).

## Test

- one red that passes on rerun: returns the files, logs FLAKY, appends .scratch/gate-flaky.log;
- one red that fails again: returns null, no FLAKY log;
- three or more reds (over MAX_RERUN_FILES): runner never called, null;
- zero reds, a non-test step or a kill code: runner never called, null.

Mutation check: treat a failed rerun as green; the failing-again case must fail.
