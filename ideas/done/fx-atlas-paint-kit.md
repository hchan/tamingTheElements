---
status: done
added: 2026-12-08
sim: no
size: S
---

# fx-atlas-paint-kit: share blob/poly/Ctx2D between atlas painters

files: new src/game/fx/atlas-paint-kit.ts; src/game/fx/cc-view-atlas.ts, src/game/fx/idle-aura-paint.ts; new src/game/fx/atlas-paint-kit.test.ts.

Goal: cc-view-atlas.ts and idle-aura-paint.ts define the same Ctx2D type, blob and white poly. Move all three into the kit and import them in both files. idle-aura-paint keeps re-exporting Ctx2D for its test. trap-paint.ts is left alone (a branch holds it).

Acceptance: neither file defines blob or poly any more; atlas output unchanged.
