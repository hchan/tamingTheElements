---
status: done
added: 2026-12-08
sim: no
size: S
---
# fx-progress-dedupe

`progress(t, from, ticks)` is exported identically from src/game/fx/defence-fx.ts, terrain-fx.ts and weather-fx.ts. Keep the one in defence-fx.ts; terrain-fx and weather-fx re-export it (`export { progress } from './defence-fx'`). Acceptance: one `function progress` under src/game/fx.
