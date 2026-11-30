---
status: brainstorm
size: S
added: 2026-11-30
---

# e2e raw waits: pause-menu and tour specs

Label the unlabelled expect.poll calls and swap page.waitForFunction(ARENA_READY) for waitForArena in tests/e2e/pause-menu.spec.ts (7 raw waits) and tour.spec.ts (6); lower their entries in tests/repo/fixtures/e2e-raw-waits.json. Test: e2e-raw-waits.test.ts fails with entries at 0 before the spec edit. Run both specs through the e2e router.
