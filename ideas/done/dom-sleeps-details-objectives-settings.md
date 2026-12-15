---
status: done
added: 2026-12-15
priority: medium
---

# Dom tests: no real sleeps in details, objectives, settings sections

sim: no | size: small

Replace `setTimeout(r, 0)` sleeps in character-details, objectives-focus and settings-sections dom tests with `await Promise.resolve()` flushes or `vi.waitFor`, and remove their three ALLOW_MAIN entries in tests/repo/dom-no-real-sleeps.test.ts. Acceptance: those dom tests and the repo guard pass.
