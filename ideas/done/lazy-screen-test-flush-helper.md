---
status: done
added: 2026-12-15
priority: medium
---

# lazy-screen test flush helper

lazy-screen.test.ts repeated `await new Promise((r) => setTimeout(r, 0))` nine times. Use one named `flushMacrotask()` (exported from the test-only src/game/app/flow-kit.ts) so the intent is greppable. No raw setTimeout left in the file.
