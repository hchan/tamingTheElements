---
status: done
added: 2026-11-30
sim: no
size: S
---

# Test for idle-aura-atlas.ts

`src/game/fx/idle-aura-atlas.ts` (`ensureAtlas`) has no test. A fake scene with a recording canvas context covers it without Phaser or a GPU: cached early return, cell grid and frame names, null texture/context path, grain clamping and alpha scaling. No behaviour change.
