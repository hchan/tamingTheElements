---
status: done
added: 2026-12-15
priority: medium
---
# dom sleeps: key-bindings pair

Replaced the `setTimeout(r, 0)` flush in key-bindings.dom.test.ts and key-bindings-initial.dom.test.ts with microtask flushes plus `vi.waitFor`, and removed both from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
