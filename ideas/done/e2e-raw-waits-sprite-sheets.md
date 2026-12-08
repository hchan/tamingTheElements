---
status: done
size: S
added: 2026-11-30
---

# e2e raw waits: sprite-sheets.spec.ts

The 11 unlabelled `expect.poll` calls got a `{ message }` and the 3 `page.waitForFunction(ARENA_READY)` calls became `waitForArena`; the grandfather entry in `tests/repo/fixtures/e2e-raw-waits.json` is now poll 0, waitForFunction 0 (expects floor of 25 kept).
