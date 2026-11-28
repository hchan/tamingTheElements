---
status: idea
added: 2026-11-28
---

# Wire `applyCcPose` / `applyCcRelease` into the pose layer

`src/game/views/cc-pose.ts` has no caller outside its tests (grep 2026-11-28), so no CC body pose or tint reaches the hero sprite; only the overlay (`cc-view.ts`) is live. Hook the `CcTracker` state (kind, hold, release) into `pose-layer.ts`, add a frost tint for iced and a lying pose for downed. Needs the pose-layer.ts pool claim.
