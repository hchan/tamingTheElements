---
status: done
added: 2026-11-11
priority: medium
---

Status (2026-11-27 triage): procedural tile floor shipped; remaining: patch autotile borders, lower-contrast air stage, decoration variety, gameplay tiles, Lighting and Noise backgrounds.

Status (2026-11-29): lower-contrast air stage shipped on branch tile-air-contrast (view only): per-stage TILE_DETAIL_ALPHA / FLOOR_VEIL_ALPHA in terrain-tiles.ts, air detail tiles at 0.45 alpha and a 0.32 edge-colour veil over the painted floor (terrain-floor.ts). Still open: patch autotile borders, decoration variety, gameplay tiles, Lighting and Noise backgrounds.

Status (2026-11-29, patch autotile borders): shipped on branch tilemap-environments (view only): pure patchCover/borderGrid in terrain-tiles.ts (4-bit N/E/S/W edge masks plus 4 outer corners, 19 tiles), a runtime canvas atlas (no asset file, patch colour at 0.34 alpha fading over 14 px) and a second tilemap layer in terrain-floor.ts rebuilt only when stage or patch rects change; terrain-view.ts passes ar.patches. Still open: hand-painted border art per element, decoration variety, gameplay tiles, Lighting and Noise backgrounds.

# Randomised tilemap environments

Fire, water, air, earth arenas as seeded tile maps with better art. Done: procedural tile floor under the terrain patches (view only). Open: patch autotile borders, lower-contrast air stage, decoration variety, gameplay tiles as a separate change, Lighting and Noise backgrounds.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Status (2026-11-29, decoration variety): shipped on this branch (view only): pure decorGrid (seeded `tiledecor.<element>`, 6 natural kinds per stage, 4% of cells, point-symmetric, skips patch-covered cells) and a runtime canvas atlas painter (paintDecorAtlas) in terrain-tiles.ts, wired as one more tilemap layer in terrain-floor.ts; no asset file, no src/core. Not yet seen in a real-game screenshot; shapes are simple placeholders. Still open: hand-painted decoration art, gameplay tiles, Lighting and Noise backgrounds.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Closed slice (2026-12-20 verified): patch autotile borders, lower-contrast air stage, gameplay tiles, Lighting and Noise backgrounds all exist on main (see Closed 2026-12-10).

Status (2026-12-01, decoration art): paintDecorAtlas now draws a per-kind natural prop for each of the 24 cells (embers/cracked char/charwood, wet stones/reeds/driftwood, rock/grass/roots/moss, feathers/wisps/dust) with shade, body, light and accent inks, clipped to the tile, integer-hash jitter; view only (terrain-tiles.ts), no src/core. Tested by a recording-ctx atlas test (branch tilemap-environments). Still open: gameplay tiles, Lighting and Noise backgrounds.

## Closed 2026-12-10

Evidence: procedural floor, patch autotile borders, air contrast, decoration variety and decoration art all shipped (terrain-tiles.ts, terrain-floor.ts; see the status lines above). Lighting and Noise backgrounds shipped as [tilemap-noise-lighting-backdrop](../done/tilemap-noise-lighting-backdrop.md) and [tilemap-floor-lighting](../done/tilemap-floor-lighting.md) (src/game/fx/floor-light.ts, stage-noise.ts). Gameplay tiles already exist in the sim (TERRAIN_FIRE_PM, TERRAIN_WATER_HEAL_PM, TERRAIN_AIR_PM in src/core/sim/arcade-numbers.ts; [own-element-tile-effects](../done/own-element-tile-effects.md)). Hand-painted border art belongs to the art session; the epic [ability-effects-weather-terrain-art](../epics/ability-effects-weather-terrain-art.md) carries it.

## Outcome

Verified on main 2026-12-20: autotile borders (`patchCover`, `borderGrid` in `src/game/fx/terrain-tiles.ts`), air contrast (`FLOOR_VEIL_ALPHA`, `TILE_DETAIL_ALPHA`), gameplay tiles (`TERRAIN_FIRE_PM`, `TERRAIN_WATER_HEAL_PM`, `TERRAIN_AIR_PM` in `src/core/sim/arcade-numbers.ts`), `src/game/fx/floor-light.ts` and `stage-noise.ts`. Hand-painted border art is not on main and the epic ability-effects-weather-terrain-art does not mention borders, so it is filed as [tilemap-hand-painted-border-art](../brainstorm/tilemap-hand-painted-border-art.md); the epic was not edited.
