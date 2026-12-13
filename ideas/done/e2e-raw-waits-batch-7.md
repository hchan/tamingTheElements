---
status: done
added: 2026-12-13
priority: medium
---
# e2e raw waits batch 7

Replaced the raw `page.waitForFunction(ARENA_READY)` in stage-hazards, status-fx, super-impact-shot and weather-particles specs with `waitForArena`; ratchet counts in tests/repo/fixtures/e2e-raw-waits.json lowered to 0.
