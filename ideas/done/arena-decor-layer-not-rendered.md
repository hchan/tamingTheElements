---
status: done
added: 2026-12-01
sim: no
size: S
---

# Arena terrain decor tile layer is not visible

Decor layer built in src/game/fx/terrain-floor.ts (depth floor + 0.0005) never shows in real PC e2e screenshots, although it exists, is visible, alpha ~1. Objects near depth -0.8 are hidden. Find the cause, fix minimally, pin ordering in a test, prove with a screenshot per element stage. Does not touch decor-props sizing in terrain-tiles.ts.

Progress 2026-12-01: merged (f970a4502): stage-noise alpha now in colours, not Shader setAlpha; follow-up arena-floor-look-after-noise-fix covers the floor look review.
Resolved by f970a4502.
Done 2026-12-01: f970a4502 stage-noise Shader ignored setAlpha (NOOP) and drew opaque over the floor; alpha now in noise colours, tests pinned; floor-look review filed as arena-floor-look-after-noise-fix
