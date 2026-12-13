---
status: done
added: 2026-12-13
priority: medium
---

# Raw waits batch 5

idle-aura, idle-motif and pseudo3d-orbit use `waitForArena`; playtest-replay uses `waitFor` for the replay viewer arena scene.
Their `waitForFunction` counts in `tests/repo/fixtures/e2e-raw-waits.json` are 0.
