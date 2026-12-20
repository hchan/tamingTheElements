---
status: idea
added: 2026-12-20
sim: no
size: M
priority: low
---

# Hand-painted tile border art per element

Split from tilemap-environments. Patch autotile borders are a runtime canvas atlas (patch colour fading over 14 px, `src/game/fx/terrain-tiles.ts`); hand-painted border art per element (fire, water, air, earth) is not on main. Art must follow Fiara's rigged and baked look and go through the art-director gate; the epic ability-effects-weather-terrain-art does not currently carry it, so relink there if the owner wants it as an epic child.

Files: `src/game/fx/terrain-tiles.ts`, asset manifest (shared). Acceptance: real-game screenshot per element stage.
