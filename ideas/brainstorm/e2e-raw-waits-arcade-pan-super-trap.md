---
status: brainstorm
size: S
added: 2026-11-30
---

# e2e raw waits: arcade-pan, arcade-super, a11y-trap

Same migration as commit 48f878c0b (sprite-sheets) for tests/e2e/arcade-pan.spec.ts (6), arcade-super.spec.ts (5) and a11y-trap.spec.ts (5): add { message } to unlabelled expect.poll, swap page.waitForFunction(ARENA_READY) for waitForArena, lower the entries in tests/repo/fixtures/e2e-raw-waits.json. Run the specs through the e2e router.
