---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests in src/game/fx, part a

First 12 files (alphabetical; boulder-path-fx and ability-aura.snag-lash skipped) had their `toBeGreaterThan(0)` guards replaced with exact values, each measured twice (identical): ability-aura, ability-smooth (monotonic check plus pinned endpoints), ambient-overlays-view, ambient-overlays, ambient-weather-view, bloat-slime-paint, brazgor-fx, brine-leech-paint, cast-fx-paint, cc-fx-look, cc-fx-parts, cc-fx. Only painter and table logic is pinned, no frame counts or manifest sizes.

Real production mutations, each failed the touched test and was reverted with git checkout:
- ability-smooth.ts COLUMN_END_SCALE_Y 0.7 -> 0.6
- brazgor-fx.ts impact offset 44 -> 45
- brine-leech-paint.ts drip amplitude 0.4 -> 0.3
- ambient-overlays.ts FLASH_PEAK 0.3 -> 0.4 (view test) and dropping fogDrift (layers test)
- ambient-weather-view.ts weight denominator doubled
- bloat-slime-paint.ts smear flecks 4 -> 3
- ability-aura.ts plates loop 4 -> 3
- cast-fx-paint.ts dropped the lure glow fill line
- cc-fx-look.ts STUN -> STUNS (cc-fx-look test) and shake release 140 -> 160 (cc-fx test)
- cc-fx-parts.ts gust band segments 12 -> 10

Left for part b (still contain a weak pattern, alphabetical):
cc-view-status, cc-view, chaos-orb-cue, cleanse-view, crimson-fire-cue, cutin-view, defence-rope, defence-trail, defence-view, dust-devil-paint, earth-light, echo-afterimage, element-colors, event-fx, fx-hud-3-mutation-probes, gem-view, glimmaw-fx, gnarlroot-paint, grave-tusks-paint, hazard-marks, hit-debris-view, hit-debris, hit-feel, hit-mark, hyalia-zephra-abyssor-fx, idle-aura-earth-water-pins, idle-aura-lines, idle-aura-paint, idle-aura-view, idle-aura, impact-view, kindrel-fx, ouroth-fx, own-element-fx, own-element-view, pop-lanes, quarrak-fx, quarrak-hit-fx, resonance-chime-paint, shock-parts, shock-view, spore-specks, stage-ambient, status-dot-view, status-ring-art, status-ring, super-band, super-burst, super-layout, super-runner, terrain-ambient-water, terrain-ambient, terrain-decor-draws, terrain-floor, terrain-fx, terrain-mote-stages, terrain-particle-paint, terrain-stage-layout, terrain-stage, terrain-tiles, terrain-view-chips, terrain-view-draw, terrain-view-parts, trap-fx, trap-life-pips, trap-paint-moth, trap-paint, void-floor, weather-fx, weather-paint, weather-particles-view, weather-particles, weather-view (all `src/game/fx/*.test.ts`).
