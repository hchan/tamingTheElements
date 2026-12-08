---
status: done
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

## Real-game screenshot and wall time (2026-11-30, measurement, PC e2e, Chromium)

Spec: `tests/e2e/arcade-rounds.spec.ts` "Arcade intro banner: screenshot at tick 60 and wall time (qa-r110)" (long gate, untagged). Run with `SHOT_DIR=.scratch/e2e-shots TTE_E2E_PC_ONLY=1 pnpm e2e -- tests/e2e/arcade-rounds.spec.ts -g qa-r110`; PC job 20261130-022911-short-651c06, 1 passed.

- Screenshot at tick 60 (Sindarosa vs Rokcore, 1280x720): "ROUND 1" is one medium banner in the middle on a dark strip, about 250 px wide, not blocking the fighters; the two hero names sit large on the left and right as a backing strip. Nothing is oversized. One nit seen: the small "Press to join in (J)" label overlaps the round timer "90" at top centre.
- Wall time, free-running (measurement, one run, rAF polling): banner first visible 105 ms after the Fight! click, FIGHT! shown at 1124 ms, banner hidden at 1906 ms. So ROUND 1 plus FIGHT! is about 1.8 s on screen (about 1.4 s intro plus FIGHT! hold), not 3 s.

Verdict: the r110 "large, about 3 s" finding no longer holds on main; the banner is 1.4 s in the sim and about 1.8 s in the real game, and the first move is not dropped. Close this idea. No "ready" cue needed. Optional tiny follow-up: the "Press to join in (J)" label overlapping the timer during the intro.

## Closed (intro-banner-ready, 2026-11-29)

Main already behaves as wanted: sim intro 70 ticks (1.4 s), the ROUND 1 banner is one medium strip, ROUND 1 plus the FIGHT! banner is about 1.8 s on screen (the FIGHT! banner at tick 70 is the visible "ready" cue), and the first move after FIGHT! is taken. No view change made; ROUND_INTRO_TICKS and src/core untouched. The join-in label vs timer overlap was fixed separately (join-in-timer-overlap).
