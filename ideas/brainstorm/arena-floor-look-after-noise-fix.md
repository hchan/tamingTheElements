---
status: idea
added: 2026-12-01
sim: no
size: S
priority: medium
---

# Review arena floor look now that the stage-noise layer is translucent

arena-decor-layer-not-rendered found the stage-noise Shader (depth -0.78) drew opaque (Shader.setAlpha is a NOOP), hiding the painted floor, tile details and decor. Alpha now lives in the noise colours, so players see the real floor for the first time. Review: fighter readability and contrast (arcade-floor-contrast-shots.spec.ts), veil alpha, decor/tile alpha and the noise alphas in STAGE_NOISE, and the floor-light sheet (-0.77). Shots: .scratch/arena-decor-layer-not-rendered/shots (in the builder worktree). Also check other Shader-based layers for setAlpha no-ops (git grep setAlpha near noisesimplex2d / Shader).
