---
status: done
added: 2026-11-30
---

# e2e raw waits: ability-fx, cc-fx, fx-map-sprites, hit-mark-element, ice-shock-fx, effect-sprites-shot

Same pattern as commit 48f878c0b: `{ message }` on `expect.poll`, `waitForArena` for ARENA_READY, labelled `waitFor` (tests/e2e/support/wait) for other `waitForFunction`; lower only these specs' entries in tests/repo/fixtures/e2e-raw-waits.json. Specs: ability-fx, cc-fx, fx-map-sprites, hit-mark-element, ice-shock-fx, effect-sprites-shot. Verify with the ratchet test and the specs via `pnpm e2e -- <specs>`. Sim: no.

Done: 8 waitForFunction(ARENA_READY) -> waitForArena, 2 polls labelled; the six fixture entries lowered to poll 0 / waitForFunction 0.
