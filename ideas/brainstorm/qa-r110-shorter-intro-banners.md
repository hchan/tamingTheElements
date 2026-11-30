---
status: idea
added: 2026-11-27
source: qa-r110-findings.md #11
---

# Shorter intro banners and a visible "ready" moment (QA r110 #11)

SINDAROSA / WISPERA / ROUND 1 banners are large and hold input for about 3 s; the first Tab or move during FIGHT! was ignored in an early attempt. Main has `ROUND_INTRO_TICKS = 70` (1.4 s at 50 Hz) in `src/core/data/arcade.ts`, so the value may already be shorter than the r110 build. Re-measure first.

Small scene-timing work package if still long: shorten the banner, add a "ready" cue, and keep the sim tick count unchanged unless a golden is re-recorded (state the reason in the commit). Verify with a real-game screenshot per the play-local skill.

## Re-measure on main (2026-11-30, measurement, Node/vitest, sim only)

Scratch vitest on main (9225785c5), Sindarosa vs Pax, Arcade rules, holding `Cmd.right` from tick 0 for P1:

- `ROUND_INTRO_TICKS` = 70 ticks = 1400 ms at 50 Hz (measured; r110 build reported about 3 s).
- `fight` event fires at tick 70 (1400 ms).
- Held input is ignored for ticks 0-69 (x unchanged); the first move is taken at tick 71 (1420 ms), i.e. the first tick after FIGHT!. So the first move during FIGHT! is taken by the sim.
- Pinned by `round.test.ts` "intro" (a press in the last 8 ticks of the intro is buffered into the first fight tick).
- Not measured: banner wall time in the real game (HUD banner `until` = 2 + ROUND_INTRO_TICKS per round-announcer.test.ts) and a real-game screenshot; no PC e2e run was made.

Verdict: sim hold is already 1.4 s and the first move is not dropped; the 3 s / ignored-input report predates 90 -> 70 (SIM_VERSION 51). Next (optional, narrow): one PC-router screenshot of the banner at tick 60 to confirm banner size, then close this idea.
