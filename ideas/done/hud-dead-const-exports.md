---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD dead const exports

Check whether the exported constants in `src/game/hud/action-bar-layout.ts` and `src/game/hud/round-announcer.ts` have any importer
(src, tests, tools); drop `export` from those with none.

## Result

Nothing to change. Unexporting every const in both files and running `pnpm typecheck` produced an error for each of the 41 names, so
every export has a real importer (action-bar.ts, round-parts.ts, round-view.ts, join-in-screen.ts, terrain-view-frame.ts,
weather-view.ts or a test). The suspected dead exports (ICON_PAD, SHEET_COLS, TIMER_Y) are imported by action-bar.ts or round-parts.ts.
