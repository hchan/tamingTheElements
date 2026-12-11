---
status: done
added: 2026-12-08
sim: no
size: S
---

# Assert the prefetch timeout fallback in main.dom.test.ts

The test "falls back to a timeout without requestIdleCallback, and waits for load otherwise" only checks a load listener is a function. Assert the `{ once: true }` load listener, no setTimeout before the handler runs, and one setTimeout with delay 1000 after.
