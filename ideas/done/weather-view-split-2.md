---
status: done
size: S
added: 2026-11-29
---
# Split mountWeatherView, second slice

After weather-view-split, mountWeatherView in src/game/fx/weather-view.ts is still 196 lines (limit 120). Move the stateful draw closures (drawBadge, drawCharge, drawSky, draw) into a view object in src/game/fx/weather-paint.ts. No behaviour change.

Acceptance: eslint max-lines-per-function clean on weather-view.ts; weather tests unchanged and green; new test on the view object; report that the size-grandfather entry can go (do not edit it). No src/core.
