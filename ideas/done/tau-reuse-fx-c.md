---
status: done
added: 2026-12-08
---
# Reuse TAU in remaining src/game/fx files

Replace literal `Math.PI * 2` with the shared `TAU` from `src/game/fx/tau.ts` in glimmaw, trap, grim, umbrel, cleanse, kindrel, chaos-orb-cue, terrain-pad, quarrak, terrain-tiles, terrain-props and status-dot-view. Behaviour identical.
