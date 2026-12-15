---
status: done
priority: medium
added: 2026-12-15
---

# DOM tests: replace real sleeps in garrison and guide-lazy

Replace `setTimeout(r, 0)` sleeps in src/ui/screens/garrison.dom.test.ts and guide-lazy.dom.test.ts with microtask flushes
and drop both from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
