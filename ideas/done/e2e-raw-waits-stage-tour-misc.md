---
status: done
added: 2026-11-30
---

# E2E raw waits: stage-tour-misc

Migrate bare `expect.poll` (add `{ message }`), `ARENA_READY` `waitForFunction` (use `waitForArena`) and other `waitForFunction` (labelled `waitFor`) in: tour-fight-match.spec.ts, terrain-chips-water.spec.ts, stage-ambient.spec.ts, smoke.spec.ts (tests/e2e/). Pattern: commit 48f878c0b. Trust the spec over any count here.
Files: those specs and their entries in tests/repo/fixtures/e2e-raw-waits.json. Tests: tests/repo/e2e-raw-waits.test.ts fails with the lowered entries on old specs, passes after; run the specs via the router. Sim: no.
