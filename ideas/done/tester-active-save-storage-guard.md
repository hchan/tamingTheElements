---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# activeSaveStorage must survive blocked localStorage

`activeSaveStorage()` (src/game/platform/tester/session.ts) reads `globalThis.localStorage` unguarded; the read throws SecurityError when storage is blocked, outside the try in loadSave. Use `safeLocalStorage()` and fall back to an empty reader. Also fix the stale sessionStorage comment on the app-wide `tester`.
