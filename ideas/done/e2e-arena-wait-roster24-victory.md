---
status: done
added: 2026-12-16
priority: medium
sim: no
size: S
---

# Use waitForArena in roster24-pick and victory-still, drop the repeat waits in cutin

Commit 01d66275a raised `waitForArena` (tests/e2e/support/wait.ts) to 55 s, but roster24-pick.spec.ts and victory-still.spec.ts still use a bare `waitFor(page, ..., ARENA_READY)` that stops at the 30 s default, and cutin.spec.ts repeats the wait right after `waitForArena`.

Acceptance: no `ARENA_READY` wait left in the three files; tests with the default 60 s timeout get 120 s; the three specs pass with `--repeat-each 5` through the e2e router; tests/repo/e2e-raw-waits.test.ts green.
