---
status: done
added: 2026-11-28
---

# Downed hero does not read as lying

Real-game screenshot (cc-fx-shot.spec.ts, `SHOT_DIR`, curomo vs pax, 12 ticks after grantStatus 12) shows the downed hero almost identical to the baseline: upright, sunk a few px. Cause: `applyCcPose` downed uses `CC_OFFSET_MAX` 6 px and `CC_ROT_MAX` 8 degrees (the shared pose clamp), too small to read as lying. Needs a larger downed-only tip (for example 60-90 degrees about the feet, or a squash-flat scale) that bypasses the generic clamp, keeping the hurtbox/overlay unaffected, then a new screenshot. Cross-check cc-pose.test.ts clamp assertions. Blocks moving cc-pose-wiring to done.

Shipped: 2026-11-28, downed tips 75 deg about the feet and sinks 10 px (CC_DOWNED_ROT/CC_DOWNED_OY in cc-pose.ts), bypassing the generic clamp; real-game shot reads lying (the shot crop is centred on the upright feet, so the body lies off to the right edge).
