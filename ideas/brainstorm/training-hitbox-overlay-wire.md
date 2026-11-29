---
status: idea
added: 2026-11-28
---

# training-hitbox-overlay-wire

`mountHitboxOverlay(scene, view, alpha, () => panel.state().showHitboxes)` (src/game/fx/hitbox-overlay.ts) exists and the panel has the Hitboxes toggle, but the training scene (src/game/app/training.ts) does not yet call it. Wire it in and add a screenshot or e2e check. Size S, non-sim. Boxes are the sim boxes (w,h); melee and projectile boxes are drawn in yellow.
