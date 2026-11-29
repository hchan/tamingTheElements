---
status: idea
added: 2026-11-27
source: qa-r110-findings.md #11
---

# Shorter intro banners and a visible "ready" moment (QA r110 #11)

SINDAROSA / WISPERA / ROUND 1 banners are large and hold input for about 3 s; the first Tab or move during FIGHT! was ignored in an early attempt. Main has `ROUND_INTRO_TICKS = 70` (1.4 s at 50 Hz) in `src/core/data/arcade.ts`, so the value may already be shorter than the r110 build. Re-measure first.

Small scene-timing work package if still long: shorten the banner, add a "ready" cue, and keep the sim tick count unchanged unless a golden is re-recorded (state the reason in the commit). Verify with a real-game screenshot per the play-local skill.
