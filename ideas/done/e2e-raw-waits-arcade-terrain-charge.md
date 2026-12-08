---
status: done
size: S
added: 2026-11-30
---

# e2e raw waits: arcade-terrain and arcade-charge

Same migration as commit 48f878c0b (sprite-sheets) for tests/e2e/arcade-terrain.spec.ts (7) and arcade-charge.spec.ts (6): add { message } to unlabelled expect.poll, swap page.waitForFunction(ARENA_READY) for waitForArena, lower the entries in tests/repo/fixtures/e2e-raw-waits.json. Run the specs through the e2e router.

Done: terrain 3 polls labelled + 2 waitForArena; charge 3 polls labelled + 1 waitForArena. Fixture now poll 0 / waitForFunction 2 each (the rest are paused and hash waits).
