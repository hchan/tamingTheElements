---
status: done
added: 2026-12-13
priority: medium
---

# E2E raw waits: batch 3

element-marks, elemental-heroes-shot, fight-hud-shots and fire-blast-fade-shot use `waitForArena` from tests/e2e/support/wait.ts
(fight-hud-shots keeps its 90 s timeout) instead of `page.waitForFunction(ARENA_READY)`; their `waitForFunction` rows in
tests/repo/fixtures/e2e-raw-waits.json drop to 0.
