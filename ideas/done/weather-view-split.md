---
status: done
size: S
added: 2026-11-29
---
# Split mountWeatherView

Split the 314-line mountWeatherView in src/game/fx/weather-view.ts into helpers in a new src/game/fx/weather-paint.ts; no behaviour change.

Acceptance: new unit test on the paint helpers; existing weather tests unchanged; drop the size-grandfather entry if it goes.
No src/core change. PC-only browser runs; no laptop gates.
