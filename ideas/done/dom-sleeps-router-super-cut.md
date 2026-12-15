---
status: done
priority: medium
added: 2026-12-15
---

# DOM tests: replace real sleeps in router and super-cut

Replace `setTimeout(r, 0)` sleeps in src/ui/router.dom.test.ts and src/game/fx/super-cut.dom.test.ts with microtask flushes
(pattern of 5f20cd2b2) and drop both from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
