---
status: done
added: 2026-12-13
priority: medium
---

# Guard: no localStorage-only save store for the player's real save

The real save lives in IndexedDB (`createSaveStore`); localStorage is only a mirror read back when IndexedDB is empty. Two modules built a
localStorage-only store for it (`tour-clears.ts`, fixed by `tour-clears-idb`; `src/ui/screens/objectives.ts`, being fixed by
`objectives-screen-real-store`) and lost writes. Add a `tests/repo` guard that fails on `createLocalSaveStore(browserStorage()` in `src/`
outside the store module and the tester slot in `session.ts`. Land it after `objectives-screen-real-store` merges, or it is red on main.
