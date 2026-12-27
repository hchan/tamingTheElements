---
status: idea
added: 2026-12-27
priority: high
size: M
sim: yes
---
# Run Away and Run Towards: a 3 second speed boost, a way out of a stun, and a 5 second cooldown

## Request (owner, 2026-12-27)

"find a way to enhance run towards, run away ... maybe small boost speed for 3s and/or temp debuff to remove stuns with 5s cooldown"

## Problem

Run is as fast as walking (`RUN_AWAY_SPEED_PM` and `RUN_TOWARDS_SPEED_PM` are both 1000), lasts 5 s and then needs 7 s.
Holding a direction does the same job, so there is little reason to press it. It also cannot start while stunned.

## Decision (coordinator, 2026-12-27)

Two parts, each with its own switch, so they can be measured and kept or dropped separately.

- **Part A, speed.** A run lasts 3 s (150 ticks) at 1.2 times walking speed; the cooldown is 5 s (250 ticks) from the
  run's end. Same numbers for Run Away and Run Towards. 1.2 is a first guess: measure 1.15 and 1.25 if 1.2 moves a hero too far.
- **Part B, stun break.** "Remove stuns" is read as: pressing Run while stunned ends the stun and starts the run. It uses
  the same 5 s cooldown. It does not work on a stun from a Super, while rooted or held, or during a hit freeze.
  The break gives no invulnerability of its own (Run Away keeps its 6 ticks), so a well-timed follow-up still lands.

Part B is the bigger change: with Run ready, a hero can leave any normal combo once. If it shortens combos too much,
fall back to a longer cooldown after a break before dropping it.

## Plan

1. Build both parts switched off, one sim flag each, with tests; no golden, baseline or SIM_VERSION change.
2. Computer opponent: Normal and Hard use the break; Easy does not. Same switch as Part B.
3. Measure off, A, and A with B: 1v1 and 2v2 win rates, fight length, average combo length and timeouts.
   Go live only when no hero moves more than 5 points and timeouts do not rise.
4. Switch on in its sim-slot turn, before the 3v3 tuning: SIM_VERSION, goldens, baselines, Help and Guide text, the
   training frame data, `docs/FUN-DESIGN.md` 2.29.
5. Show it: a short speed streak while boosted and a clear cue on a stun break, both readable in high contrast and calm
   with reduced motion. Check with real-game screenshots.

## Files

- `src/core/data/arcade.ts`
- `src/core/flags.ts`
- `src/core/sim/systems/arcade/run.ts`
- `src/core/sim/systems/arcade/run-move.ts`
- `src/core/sim/systems/arcade/stun.ts`
- `src/core/agents/scripted-ai/arcade-movement.ts`
- `src/core/agents/scripted-ai/arcade-steer.ts`
- `docs/FUN-DESIGN.md`

## Progress

- OPEN slice: both parts built, switched off
- OPEN slice: measured
- OPEN slice: switched on with cues and help text
