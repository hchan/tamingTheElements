# fix-arcade-terrain-classic-chunk

status: done
added: 2026-12-08
sim: no
size: S

arcade-terrain.spec.ts 'Classic never loads the terrain view' failed: 3a46c7302 made eager arena-logic.ts import STAGE_ELEMENTS from fx/terrain-fx, which the terrain-view manualChunk pulled into the eager graph. Fix: STAGE_ELEMENTS lives in fx/element-colors.ts (re-exported by terrain-fx).
