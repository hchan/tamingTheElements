---
status: brainstorm
added: 2026-11-29
---

# Leftover call sites that read only the OS reduced-motion query

sim: no | size: small | blocked-by: none

The first slice fixed ko-collapse, ko-still and help.ts. Still reading only `window.matchMedia('(prefers-reduced-motion: reduce)')` instead of `getPrefs().reduceMotion`:

- src/game/fx/ko-fallback.ts (`showKoFallback`) and src/game/fx/victory-still.ts (`showVictoryStill`, flash path): both are gated by empty sets today (`KO_FALLBACK_HEROES`, `FLASH_HEROES`), so a test needs the set stubbed or exported for tests. Swap in `getPrefs().reduceMotion`.
- src/game/app/tour.ts lines ~62 (`tourMapView` reduced arg) and ~302 (`showSplash` skip): swap in `getPrefs().reduceMotion` (already imported there); test via a tour dom test with saved prefs set.
- src/game/fx/victory-still.ts chip burst and ko-collapse-particles animate calls are only reached through the above, no separate fix.

Already fine: Arena.ts, Cinematic.ts (wipeReduced), tutorial.ts, portal-fx.ts. `roster-view.ts` scrollIntoView has no smooth behaviour.
