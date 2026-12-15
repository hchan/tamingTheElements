---
status: done
priority: medium
added: 2026-12-15
Sim: no
---

# DOM sleeps in board-open and board-route-screens tests

Replace the real `setTimeout` sleeps with `vi.waitFor` on the asserted DOM state and drop both files from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
