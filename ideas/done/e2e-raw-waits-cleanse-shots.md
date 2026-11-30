---
status: done
size: S
added: 2026-11-30
---

# e2e raw waits: cleanse-fx, ghost-bar-shot, hero-portrait-shot

Migrate tests/e2e/cleanse-fx.spec.ts (4), ghost-bar-shot.spec.ts (4) and hero-portrait-shot.spec.ts (4) (see commit 48f878c0b for the pattern): { message } on unlabelled expect.poll, waitForArena for ARENA_READY, labelled waitFor for other page.waitForFunction (the ratchet counts every waitForFunction), then lower the entries in tests/repo/fixtures/e2e-raw-waits.json to the counts left. Run the specs through the e2e router (PC). Counts in this file come from the fixture; trust the spec over them.

Done: unlabelled expect.poll calls got a { message } and page.waitForFunction(ARENA_READY) became waitForArena in all three specs; their grandfather entries are now poll 0, waitForFunction 0.
