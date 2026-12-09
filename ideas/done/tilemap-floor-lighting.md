---
status: done
added: 2026-12-01
---

# Floor Lighting over the noise backdrop

sim: no | size: M | blocked-by: tilemap-noise-lighting-backdrop (done)

Follow-up slice: use the Phaser 4 Lighting component with `noiseNormalMap` from `src/game/fx/stage-noise.ts` so fighters and patches light the floor. Must keep fighters readable (value contrast, see stage-shade.ts) and be skipped without WebGL.
