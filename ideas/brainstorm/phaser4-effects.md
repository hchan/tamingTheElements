---
status: idea
added: 2026-11-11
sim: no
size: big
blocked-by: none (measure SpriteGPULayer size and SwiftShader cost first)
---

# More Phaser 4 effects

Wipe transitions between menu, picker and arena; `SpriteGPULayer` weather ambience (check size first); Lighting and Noise backgrounds (measure SwiftShader cost); no per-projectile Glow. Done: low-life vignette.

Status: partly built: low-life vignette and Arena fade-in wipe (src/game/scenes/scene-wipe.ts) exist; remains menu/picker wipes, SpriteGPULayer weather, Lighting/Noise backgrounds.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress 2026-11-28: Cinematic scene now fades in via playSceneWipe (reduced motion honoured through wipeReduced); menu/picker are DOM, so no further Phaser scene boundary exists for wipes.
