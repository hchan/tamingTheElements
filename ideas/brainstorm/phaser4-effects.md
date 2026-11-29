---
status: idea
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
