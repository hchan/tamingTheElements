---
status: done
sim: no
size: S
added: 2026-12-08
---

# Fix the four PC-gate reds on f80bd31 (and the size:check red)

The PC unit gate (raw-20261208-140304-unit-310247) failed on four repo tests and size:check after this morning's merges: dom-nav-kit `bodyButton` lacked `type='button'` (button-type); `pick-input-drift.test.ts` imports `src/game/input/gamepad`, which is DOM-free but not on the SAFE list (no-dom-imports-in-tests); `LOGICAL_HEIGHT` is now re-exported in hud/action-bar-layout.ts so the arcade-playfield-hud regex found no `const` there; and two menu-entry files (help-guide.ts, titles.ts) imported `@core/index`, dragging the sim chunk into the entry (entry-static-imports-no-sim, size:check). Fixes: type attribute; SAFE entry; the test reads LOGICAL_HEIGHT from boot/viewport.ts; help-guide uses `@core/menu-index`; titles.ts restores its local RATING_BASE (LADDER_START_RATING is not in menu-index; its test still pins it against core). Lesson: merges ran only the cheap check, so the repo guards fired first on the PC gate.
