---
status: done
added: 2026-12-08
sim: no
size: S
---

# Display-name key single source

`src/game/app/display-name.ts` and `src/game/net/ws/display-name.ts` both declare `NameStorage`, `NAME_MIN`, `NAME_MAX` and the storage key `'tte.displayName'`. The app module imports them from the net module and re-exports (`DISPLAY_NAME_KEY` aliases `NAME_STORAGE_KEY`), so tests need no change.

Acceptance: `grep -rn "'tte.displayName'" src` finds one non-test site; the three display-name tests pass unchanged.
