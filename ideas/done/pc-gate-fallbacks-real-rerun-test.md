---
status: done
added: 2026-12-02
---

# Test realRerun (does a PC-gate red reproduce on rerun)

## Problem

`realRerun` in tools/ci/pc-gate-fallbacks.ts decides whether a red unit/repo spec reproduces alone: real (fails again), flaky (passes alone) or unknown (could not run). A wrong verdict either hides a real red as flaky or files noise. Nothing in tests/ exercised it (`grep -rnw realRerun tests` was empty), only the pure helpers.

## Proposed fix

Add tests/repo/pc-gate-fallbacks-real-rerun.test.ts that mocks `node:child_process` (a fake child process, fake timers, `process.kill` spied) and covers: exit 1 is real, exit 0 is flaky, exits 75/76/77/127/2/null, a spawn error and a timeout are all unknown, and a HEAD/sha mismatch spawns nothing.

## Test

`corepack pnpm exec vitest run tests/repo/pc-gate-fallbacks-real-rerun.test.ts`. Mutation: make `rerunOk` treat a rerun error as a pass; the unknown cases must fail.
