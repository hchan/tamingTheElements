---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
---

# p3d-frost-rim-glow

Goal: A frozen hero gets a faint icy edge glow, so the body reads as a solid frozen shape. This is an internal Glow (low inner strength, outer about 0) on the hero image while the status is `'iced'` or `'locked'`. It is turned on and off in `PoseCc.apply` next to the frost tint. The look does not move, so reduced motion is the same. It does nothing without WebGL or on the `'min'` quality tier if that is easy to pass in; otherwise WebGL only.

Files: src/game/fx/frost-rim.ts (new), src/game/fx/frost-rim.test.ts (new), src/game/views/pose-cc.ts

Test: `frost-rim.test.ts` with a fake image: the glow is on for iced and locked, off for none and other statuses, and created once only. Run `gate:fast`.

Acceptance: A real-game screenshot of an iced hero shows the edge glow. It is gone after the freeze breaks. No filter is on at rest. The gate is green.
