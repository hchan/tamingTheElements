---
status: idea
added: 2026-11-29
size: S
sim: no
---

# Pose-layer integration test for the attacker nudge

Add a test that drives `PoseLayer.consume` with a landed Arcade hit event and asserts the attacker gets the 120 ms, 4 px push toward the foe plus 6 % stretch (`strikeAt` in `pose-motion.ts`), and that it is off under reduced motion. Today only the pure motion helper is covered. Follow-up of [qa-r39-hit-feel](qa-r39-hit-feel.md).
