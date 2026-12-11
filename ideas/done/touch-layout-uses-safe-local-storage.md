---
status: done
sim: no
size: S
added: 2026-12-08
---

# touch-layout uses safeLocalStorage

touch-layout.ts had its own try/catch `defaultStore()`; reuse `safeLocalStorage()` from storage/local-save-store.ts (the one copy of the guard).
