---
status: done
added: 2026-12-08
sim: no
size: S
---
Red on main: tests/repo/tour-store-isolation.test.ts expected only the tour-model import, but the tour store now imports
safeLocalStorage (a stateless localStorage guard). Fix: allow exactly that import in the test, with a comment why it is safe.
