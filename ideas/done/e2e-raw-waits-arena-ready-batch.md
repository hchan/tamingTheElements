---
status: done
added: 2026-12-13
priority: medium
---

# E2E raw waits: ARENA_READY batch

cast-tint, arena-smoke and battle-teardown now use `waitForArena` from tests/e2e/support/wait.ts instead of
`page.waitForFunction(ARENA_READY)`; the local ARENA_READY copies (which lacked the `viewsReady()` check) are deleted and the
three `waitForFunction` rows in tests/repo/fixtures/e2e-raw-waits.json drop to 0.
