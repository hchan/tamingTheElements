---
status: done
added: 2026-11-28
---

# training-scene-wire (hitbox overlay and frame-data readout)

`mountHitboxOverlay(scene, view, alpha, () => panel.state().showHitboxes)` (src/game/fx/hitbox-overlay.ts) exists and the panel has the Hitboxes toggle, but the training scene (src/game/app/training.ts) does not yet call it. Wire it in and add a screenshot or e2e check. Size S, non-sim. Boxes are the sim boxes (w,h); melee and projectile boxes are drawn in yellow.

Also wire `setFrameData(fd)` (training-panel-view.ts, merged 2026-11-28 with the frame-data readout): feed it the startup/active/recovery of the last move the player cast, from the same scene hook. One builder owns src/game/app/training.ts for both.
