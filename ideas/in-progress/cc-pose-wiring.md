---
status: in-progress
added: 2026-11-28
---

# Wire `applyCcPose` / `applyCcRelease` into the pose layer

`src/game/views/cc-pose.ts` has no caller outside its tests (grep 2026-11-28), so no CC body pose or tint reaches the hero sprite; only the overlay (`cc-view.ts`) is live. Hook the `CcTracker` state (kind, hold, release) into `pose-layer.ts`, add a frost tint for iced and a lying pose for downed. Needs the pose-layer.ts pool claim.

Shipped 2026-11-28 (branch cc-pose-wiring): `views/pose-cc.ts` calls applyCcPose / applyCcRelease from the pose layer (after the Arcade poses) using the overlay's tracker shared via `fx/cc-share.ts`; iced gets the frost tint (FROZEN_TINT multiply, cleared on end), downed uses the cc-pose lying pose. Unit test `views/pose-cc.test.ts`. Owed: a real-game screenshot of an iced and a downed hero.
