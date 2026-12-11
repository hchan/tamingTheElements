---
status: done
sim: no
size: S
added: 2026-12-08
---

# Battle window event names in a platform leaf module

The `tte:` window event names were typed twice (constants in app/first-run-hint.ts, plain strings in hud/round-view.ts). Move the five constants into src/game/platform/battle-window-events.ts (imports nothing); first-run-hint.ts re-exports them; round-view.ts imports the three it dispatches.
