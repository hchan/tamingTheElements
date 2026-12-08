---
status: done
sim: no
size: S
added: 2026-12-08
---

# touch-controls cooldown seconds helper

`src/game/app/touch-controls.ts` repeats `Math.ceil(left / 50)` six times. Add a file-local `TICKS_PER_SEC = 1000 / TICK_MS` and a `cdText(left)` helper; replace the single `/ 50` in `weather-fx.ts` and `arena-logic.ts` the same way. No behaviour change.
