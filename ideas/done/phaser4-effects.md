---
status: done
added: 2026-11-11
sim: no
size: big
blocked-by: none (measure SpriteGPULayer size and SwiftShader cost first)
---

# More Phaser 4 effects

Wipe transitions between menu, picker and arena; `SpriteGPULayer` weather ambience (check size first); Lighting and Noise backgrounds (measure SwiftShader cost); no per-projectile Glow. Done: low-life vignette.

Status: partly built: low-life vignette and Arena fade-in wipe (src/game/scenes/scene-wipe.ts) exist, plus a 200 ms picker wipe (CSS `pickerWipe` on `#arcadePick .heroGrid` in menu-motion.css, no-preference only, pinned by tests/repo/picker-wipe-css.test.ts); remains other-screen wipes, SpriteGPULayer weather, Lighting/Noise backgrounds.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress 2026-11-28: Cinematic scene now fades in via playSceneWipe (reduced motion honoured through wipeReduced); menu/picker are DOM, so no further Phaser scene boundary exists for wipes.

Progress 2026-11-29 (measurement, step 1 of 2: SpriteGPULayer bundle size; SwiftShader frame cost not measured):
- The game does `import Phaser from 'phaser'` (8 files, default import), so the whole of Phaser 4.2.1 is already bundled; `dist/phaser.esm.js` (8,800,542 B unminified) contains SpriteGPULayer (159 mentions). Marginal bundle cost of using `this.add.spriteGPULayer` is 0 B.
- For reference, its own source is 109,420 B unminified with comments (gameobjects/spritegpulayer/*.js + the vert/frag shader modules + SubmitterSpriteGPULayer); the whole `phaser.min.js` is 1,375,976 B. Size is not a blocker (owner: size is irrelevant).
- Skill notes (v4-new-features): WebGL only, single texture per layer, populate once and never update, hide a member by scale/alpha 0.
- Next: SwiftShader frame cost of a weather layer (e.g. 5k-50k quads) via a flagged scene plus `pnpm e2e -- <spec>`; not done here.

Progress 2026-11-29 (measurement, step 2 of 2: SwiftShader frame cost of a SpriteGPULayer weather layer):
- Probe: dev/test-only `__TTE__.gpuLayer(n)` (src/game/scenes/gpu-layer-probe.ts, wired in Arena.installProbe; no production path) mounts a GPU-animated rain layer (Linear fall, looping, one 4x16 canvas texture). Spec tests/e2e/gpu-layer-cost.spec.ts (P2) logs requestAnimationFrame intervals over the `?ff=arenaDemo&manual=1` arena, 39 frames per case.
- Measurement (PC job 20261129-090458-short-f061c6, SwiftShader, headless Chromium, PC load1 about 21 from other jobs, so absolute values are noisy; first attempt of the same run exited 89 and the router re-ran it itself):
  - base (no layer): mean 85.5 ms, p95 200 ms per frame.
  - 5,000 quads: mean 173.9 ms, p95 300 ms (about +88 ms, about 17.6 ms per 1,000 quads).
  - 50,000 quads: mean 445.7 ms, p95 1033 ms (about +360 ms, about 7.2 ms per 1,000 quads; sub-linear, so part of the 5k cost is fixed setup or fill rate).
  - An earlier 90-frame version of the spec timed out at 120 s, i.e. 5k+50k with 100 frames each did not fit, consistent with the numbers above.
- Conclusion (judgement): SwiftShader is a CPU rasteriser, so these numbers say little about a real GPU (the layer is one draw call and the skill note says millions of small quads are fine on hardware), but they show 5k quads already doubles frame time under SwiftShader and 50k is unusable there.
  - GO for SpriteGPULayer weather at a few hundred to about 1,000 quads (estimate: under about +20 ms per frame in SwiftShader), only when the arena shows ambient weather, not reduced motion, and never in e2e frame-sensitive specs (keep a flag or skip under `navigator.webdriver`, as the existing ambient emitters' reduced-motion path does).
  - NO-GO for 5k-50k quads as default weather.
- Remaining for the idea: Lighting and Noise backgrounds cost; menu/picker wipes are DOM (see 2026-11-28 note).
