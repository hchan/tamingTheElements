---
status: done
added: 2026-11-13
priority: medium
---

Status (2026-11-27 triage): three-layer weather particles shipped; freeze emitters while paused done (wt-weather-p2); soft blur filter on haze done (wt-weather-p3, hazeFilterStrength, skipped without WebGL filters); remaining: painted fx sheets, tuning on the pan camera.

# Weather particle art pass (view only)

Per element weather (Sun, Rain, Sandstorm, Gale) three grim, desaturated, textured Phaser 4 particle layers (haze behind, flecks in front) over four generated grey textures; they ride the sky-tint fade and are absent under reduced motion. Eclipse keeps its old motes. Code in `src/game/fx/weather-particles*.ts`.

Not done yet: Phaser filters (blur or grain on the haze), freezing emitters while the sim is paused, painted fx sheets for leaves and embers, tuning visibility on the narrow-view pan camera.

## Follow-up (2026-11-16)

Follow-on: weather that changes during a match is filed as done/dynamic-weather-during-match.md.

## Progress (2026-11-28, wt-weather-haze-art): painted full-frame haze tried, not adopted

Tried the approved 1344x576 haze paintings (fire 49015, water 49002, earth 48987, air 48992) as a stretched image behind the fighters, in real-game headless screenshots against the shipped procedural smoke haze. At 0.30 opacity they flatten the arena into a milky wash and bury the crowd; at 0.14 they are nearly invisible but still dull the crowd strip, so they do not beat the shipped haze. Skipped, no code or assets landed. Not tried: leaf (48910/48913) and dust plume (48960) sprites, which need keying first. Embers and mist stay procedural. Remaining: painted leaf and dust sprites, tuning on the pan camera.

Progress (2026-11-28, ideas hygiene): e58a64832 recorded the haze evaluation (painted haze not adopted). Remains: painted leaf and dust sprites.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice (closed 2026-12-10 below, painted haze tried and not adopted; src/game/fx/weather-particles-view.test.ts): haze painting integration beyond the stretched-image trial, if the owner wants painted haze.

## Closed 2026-12-10

Evidence: three-layer particles, paused freeze and haze blur filter shipped (src/game/fx/weather-particles*.ts); pan-camera tuning shipped as [weather-band-zoom-and-ambient](../done/weather-band-zoom-and-ambient.md) and [ambient-weather-all-stage-shots](../done/ambient-weather-all-stage-shots.md); painted haze was tried and not adopted. Remaining painted leaf and dust sprites are art generation (tte-art-gpu-server session), carried by [roster24-ability-icons-fx-weather-art](../brainstorm/roster24-ability-icons-fx-weather-art.md).
