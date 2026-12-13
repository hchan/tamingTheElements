---
status: done
priority: high
size: S
added: 2026-11-29
---
# Re-run help-controls, arcade-rounds, procedural-fx-shots on the PC (verify-fix loop)

Three e2e specs were edited today (help chips expect [1,3,3]; raw-waits ratchet in arcade-rounds and procedural-fx-shots) with no PC e2e re-run on merged main. Run `pnpm e2e -- tests/e2e/help-controls.spec.ts tests/e2e/arcade-rounds.spec.ts tests/e2e/procedural-fx-shots.spec.ts` through the router with PC only (`TTE_E2E_PC_ONLY=1`; never fall back to the Mac; wait or report the blocker). Copy the `e2e ran on:` line. Green: record in this file and move it to done. Red: fix the spec at the root (no waitForTimeout), merge, re-run the same specs, cap 3 rounds. Files: those three specs only.

## Result (2026-11-30)

Green on the PC, round 1: 16 passed, 0 failed. `e2e ran on: PC (job 20261130-025348-short-7fbb51, short lane) -> exit 0`. No spec changes needed.
