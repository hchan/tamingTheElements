---
status: done
added: 2026-12-15
priority: low
---

# Key bindings: no-store localStorage throws test

With no SaveStore, localStorage setItem or getItem throwing must not break rebinding: bindings apply this session and status ends with NOT_SAVED_NOTE. Dom tests added in src/ui/screens/key-bindings.dom.test.ts.
