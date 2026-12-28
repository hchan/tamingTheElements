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
  the same 5 s cooldown. It does not work on a stun from a Super or while rooted or held.
  A break gives no invulnerability (Run Away's usual 6 ticks are not granted), so a well-timed follow-up still lands.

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
- `src/core/sim/systems/arcade/hit.ts`
- `src/core/sim/systems/arcade/super.ts`
- `src/core/sim/systems/arcade/combo.ts`
- `src/core/sim/systems/movement.ts`
- `src/core/sim/view.ts`
- `src/core/sim/systems/arcade/stun.ts`
- `src/game/hud/action-bar.ts`
- `src/core/agents/observation.ts`
- `src/core/agents/scripted-ai/arcade-movement.ts`
- `tools/sim/lock-run.ts`
- `src/core/sim/systems/arcade/run-boost.test.ts`
- `src/core/sim/systems/arcade/run-stun-break.test.ts`
- `src/core/agents/scripted-ai/arcade-run.test.ts`
- `tests/repo/super-chain-one-lock.test.ts`
- `tests/repo/presentation-coverage.test.ts`
- `docs/FUN-DESIGN.md`
- `docs/design/archon-magic.md`
- `src/core/sim/sim-property-kit.ts`
- `src/game/fx/run-cue.ts`
- `src/game/fx/run-cue-view.ts`
- `src/game/fx/run-cue.test.ts`
- `src/game/fx/defence-view.ts`
- `src/game/hud/run-break.ts`
- `src/game/hud/run-break.test.ts`
- `src/game/hud/stun-line.ts`
- `src/game/hud/stun-line.test.ts`
- `src/game/scenes/arena-logic.ts`
- `src/game/scenes/arena-logic.test.ts`
- `src/game/hud/action-bar-arcade.test.ts`
- `src/game/hud/action-bar-portrait.test.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/hud/round-view.test.ts`
- `src/game/app/training-frame-data.ts`
- `src/game/app/training-frame-data.test.ts`

## Rules as built (both off)

- Flags: `experimentalRunBoost` (A) and `experimentalRunStunBreak` (B), renamed from two flags nothing read.
- Only a press made after the hit breaks (one made during the hit-stop counts). A press before the hit does not.
- Refused, with nothing changed: a Super's stun, any stun while the foe's Super runs, root, crowd-control hold, guard,
  own attack or dash recovery, Run on cooldown. A Super hit raises the victim's Run cooldown to the end of its stun.
- A break grants no Run Away invulnerability, and skips the rule that a direction pressed with Run cancels it.
- With B on, a Run press in the first 15 ticks of any run does not stop it (players mash Run while stunned).
- A hero hit while running has spent that run, so cannot break until the cooldown ends.
- A plain hit that lengthens a Super's stun past the raised cooldown leaves that last part breakable.
- Echo, Treenoc and Wispera primaries root, and a root refuses the break.
- The view's `runBreakReady(id)` is the sim's own test (`runBreakReady` in `arcade/run.ts`, which `startRun` also
  uses): the Run tile says "Run: break free" and the fight line "Run breaks free" when a press would break the stun.

## Progress

- DONE slice: built switched off (both flags, tests, the computer opponent's break, the lock tool's `runTap` victim)
- OPEN slice: measure off / A / A+B in 1v1 and 2v2 (`TTE_SIM_FLAGS`), then switch on with SIM_VERSION, goldens,
  baselines, help text and the training frame data
- DONE slice: cues, shown only when the match's own flags make them happen: a speed streak on a boosted run (two still
  chevrons with reduced motion), a shard burst and BREAK FREE at a stun break, the "Run: break free" words, and the
  Training frame data's run length
- DONE slice: the view read-out `runBreakReady`, one predicate shared with `startRun`; behaviour unchanged, flags still off
