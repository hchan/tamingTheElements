---
status: done
added: 2026-12-01
---

# Tilemap noise and lighting backdrop

sim: no | size: M | blocked-by: none

A slow, dim, per-element (fire, water, earth, air) Phaser 4 noise layer over the tiled arena floor. Floor Lighting is a later slice.

## Progress

- DONE slice A: `src/game/fx/stage-noise.ts` (NoiseSimplex2D, WebGL only, depth -0.78 over the tile floor, under glow and fighters), wired in `terrain-view.ts`; alpha and flow speed per element pinned in `stage-noise.test.ts`; reduced motion freezes the flow; skipped without WebGL, factory, or on a throw.
- Floor Lighting follow-up: ideas/brainstorm/tilemap-floor-lighting.md
