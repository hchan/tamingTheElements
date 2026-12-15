---
status: done
added: 2026-12-15
priority: low
---

# online-backdrop throw test is vacuous

`vi.spyOn(Storage.prototype, ...)` in online-backdrop.dom.test.ts does not affect happy-dom sessionStorage (help test passed with the try/catch removed until it spied on `sessionStorage` itself). Switch to `vi.spyOn(sessionStorage, ...)` and mutation-prove it; check other backdrop tests for the same pattern.
