---
status: done
sim: no
size: S
added: 2026-12-08
---

# onSceneEnd helper

`X.events.once('shutdown', off).once('destroy', off)` is repeated at five sites (round-view, tag-view, pose-layer, arcade-audio, tour-windup).
Add `src/game/views/scene-end.ts` exporting `onSceneEnd(scene, off)` and use it at those sites. boot/viewport.ts, void-stage.ts and src/game/fx stay as they are.
