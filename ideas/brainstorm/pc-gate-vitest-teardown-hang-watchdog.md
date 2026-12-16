---
status: idea
added: 2026-12-16
sim: no
priority: high
---

# PC gate: vitest teardown hang burns the 1500 s cap on green tests

Finding: ideas/done/pc-gate-wallclock-cap-contention.md. Three of the PC unit-lane rc=124 jobs (b50dae, e40fdc, 7a5a6f under `.git/tte-gate/pc-gate`) ended with every test file passed but vitest (`--project core --project repo`) never printing its `Test Files` summary (or printing it and then `[vitest-pool]: Timeout terminating forks worker for test files tests/repo/browser-slot.test.ts`), so the job sat until `timeout 1500`.

Proposal:
1. Find the leaking worker: run `vitest run --project core --project repo --reporter=hanging-process` (or `--teardown-timeout`, `--pool-options.forks.singleFork` experiments) on the PC unit lane against the 7a5a6f sha 090bb165 and name the file that keeps a handle open (browser-slot.test.ts is the one named).
2. In `tools/ci/pc-job.ts` / gate stage runner, treat "last file reported and no output for 120 s" as a distinct failure reason (`vitest teardown hang`, with the process tree) and kill the stage early instead of waiting out the cap.
3. Failing-first test in tests/repo for the pure detector (log text in, verdict out).
Do not raise `LANES.unit.hardSec` (measured green runs: 380-400 s idle, 520-580 s contended).
