---
status: done
added: 2026-12-01
---

# Noise backdrop probe and per-stage spec

sim: no | size: small | blocked-by: none

Done: `TerrainState.noise {made, visible, alpha}` filled from `StageNoise.probe()`, typed in test-hook `terrain()`, unit test in terrain-view-parts.test.ts (fails without the change), new long-gate spec tests/e2e/stage-noise-shot.spec.ts (fire, water, earth, air; shot when SHOT_DIR is set).
Results: unit test and typecheck green. The browser run died on the PC (router exit 93, job lost to memory pressure), so the spec and the 4 shots are unverified; see ideas/brainstorm/noise-backdrop-shots-rerun.md.
