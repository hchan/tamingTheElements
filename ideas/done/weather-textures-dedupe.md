---
status: done
added: 2026-12-08
sim: no
size: S
---
# weather-textures-dedupe

Export `ensureWeatherTextures` and `weatherTexKey` from `src/game/fx/weather-particles-view.ts`, delete the duplicate in `ambient-overlays-view.ts`, add a test that a second call creates nothing new. Acceptance: one `weather:${id}` key builder under src/game; fx tests pass.
