---
status: done
added: 2026-12-13
priority: medium
---

# Raw waits batch 4

floor-backgrounds, hit-feel-capture, hit-juice-shot and hud-polish-r77 use `waitForArena` (hud-polish-r77 keeps its 90 s timeout).
Their `waitForFunction` counts in `tests/repo/fixtures/e2e-raw-waits.json` are 0.
