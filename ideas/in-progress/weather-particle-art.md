---
status: in-progress
added: 2026-11-13
---

Status (2026-11-27 triage): three-layer weather particles shipped; freeze emitters while paused done (wt-weather-p2); soft blur filter on haze done (wt-weather-p3, hazeFilterStrength, skipped without WebGL filters); remaining: painted fx sheets, tuning on the pan camera.

# Weather particle art pass (view only)

Per element weather (Sun, Rain, Sandstorm, Gale) three grim, desaturated, textured Phaser 4 particle layers (haze behind, flecks in front) over four generated grey textures; they ride the sky-tint fade and are absent under reduced motion. Eclipse keeps its old motes. Code in `src/game/fx/weather-particles*.ts`.

Not done yet: Phaser filters (blur or grain on the haze), freezing emitters while the sim is paused, painted fx sheets for leaves and embers, tuning visibility on the narrow-view pan camera.

## Follow-up (2026-11-16)

Follow-on: weather that changes during a match is filed as in-progress/dynamic-weather-during-match.md.
