---
status: done
added: 2026-11-30
---

# tour-store browserTourStorage test

`browserTourStorage` in src/game/app/tour-store.ts has no test. Add one in src/game/app/tour-store.test.ts: it returns the global localStorage, and returns undefined when the localStorage getter throws (private mode, blocked).
