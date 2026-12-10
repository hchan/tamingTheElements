---
status: done
added: 2026-12-08
sim: no
size: S
---

# One shared BLEND_ADD constant for fx

New `src/game/fx/blend.ts` exports `BLEND_ADD = 1` (numeric, no runtime Phaser import) with `blend.test.ts` pinning the value (Phaser cannot load in the unit project). Replaced the local `const ADD = 1` copies in cleanse-view, grim-fx, hit-streak-view, own-element-view and idle-aura-draw. cc-view-painters and void-stage keep theirs. Behaviour identical.
