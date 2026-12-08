---
status: done
added: 2026-11-30
---

# e2e raw waits: responsive (10 waits; one spec only)

Same pattern as commit 48f878c0b: `{ message }` on `expect.poll`, `waitForArena` for ARENA_READY, labelled `waitFor` (tests/e2e/support/wait) for other `waitForFunction`; lower only these specs' entries in tests/repo/fixtures/e2e-raw-waits.json. Specs: responsive (10 waits; one spec only). Verify with the ratchet test and the specs via `pnpm e2e -- <specs>`. Sim: no.
