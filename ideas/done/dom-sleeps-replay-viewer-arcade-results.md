---
status: done
added: 2026-12-15
priority: medium
---
# dom sleeps: replay-viewer and arcade-versus-results

Replaced the `setTimeout(r, 0)` sleeps in replay-viewer.dom.test.ts (setImmediate turn, needed for unhandledRejection) and arcade-versus-results.dom.test.ts (microtask flush), and removed both from ALLOW_MAIN in tests/repo/dom-no-real-sleeps.test.ts.
