---
status: done
added: 2026-11-28
---

# Wire `applyCcPose` / `applyCcRelease` into the pose layer

`src/game/views/cc-pose.ts` has no caller outside its tests (grep 2026-11-28), so no CC body pose or tint reaches the hero sprite; only the overlay (`cc-view.ts`) is live. Hook the `CcTracker` state (kind, hold, release) into `pose-layer.ts`, add a frost tint for iced and a lying pose for downed. Needs the pose-layer.ts pool claim.

Shipped 2026-11-28 (branch cc-pose-wiring): `views/pose-cc.ts` calls applyCcPose / applyCcRelease from the pose layer (after the Arcade poses) using the overlay's tracker shared via `fx/cc-share.ts`; iced gets the frost tint (FROZEN_TINT multiply, cleared on end), downed uses the cc-pose lying pose. Unit test `views/pose-cc.test.ts`. Owed: a real-game screenshot of an iced and a downed hero.

Screenshot verdict 2026-11-28 (cc-fx-shot.spec.ts via PC router, shots in worktree .scratch/cc-pose-shots, curomo vs pax): iced PASS (blue frost tint clearly visible, no clipping). Downed FAIL: the pax body still reads upright (only about 6 px sunk, at most 8 degrees tipped, CC_OFFSET_MAX/CC_ROT_MAX clamps in cc-pose.ts), not lying. Follow-up: ideas/brainstorm/downed-pose-reads-upright.md. Kept in-progress.

Shipped: iced and downed verified in real-game screenshots (downed tips about 75 degrees, merge 226accf2c).
