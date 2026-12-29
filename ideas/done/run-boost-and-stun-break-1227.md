---
status: done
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
- `src/core/sim/systems/death.ts`
- `src/core/data/text-ids.ts`
- `src/core/data/text-ids.test.ts`
- `src/core/version.ts`
- `src/game/hud/action-bar-tips.ts`
- `src/ui/screens/help-guide.ts`
- `tools/gen/record-golden.ts`
- `docs/ARCHITECTURE.md`
- `docs/DETERMINISM.md`
- `docs/ACCESSIBILITY.md`
- `docs/adr/0013-trunk-based-wps-and-flags.md`
- `tests/repo/docs-claims-adr-0013-1218bq.test.ts`
- `tests/repo/fun-metrics.test.ts`
- `src/core/flags.test.ts`
- `src/core/sim/clock.test.ts`
- `src/core/sim/match.test.ts`
- `src/core/sim/systems/arcade/run.test.ts`
- `src/core/tester/tester.test.ts`
- `src/core/agents/scripted-ai/arcade-footsies-match.test.ts`
- `src/core/agents/scripted-ai/arcade-moth.test.ts`
- `src/core/agents/scripted-ai/arcade-observation.test.ts`
- `src/core/agents/scripted-ai/arcade-tags.test.ts`
- `src/core/agents/scripted-ai/arcade-trap-flag-matrix-match.test.ts`
- `src/game/scenes/every-move-draws.dom.test.ts`
- `src/game/scenes/run-refusal.dom.test.ts`
- `tests/repo/arch-arcade-numbers-doc.test.ts`

## Rules as built (both on by default)

- Flags: `experimentalRunBoost` (A) and `experimentalRunStunBreak` (B), renamed from two flags nothing read.
- Only a press made after the hit breaks (one made during the hit-stop counts). A press before the hit does not.
- Refused, with nothing changed: a Super's stun, any stun while the foe's Super runs, root, crowd-control hold, guard,
  own attack or dash recovery, Run on cooldown. A Super hit raises the victim's Run cooldown to the end of its stun.
- A break grants no Run Away invulnerability, and skips the rule that a direction pressed with Run cancels it.
- With B on, a Run press in the first 15 ticks of any run does not stop it (players mash Run while stunned).
- A hero hit while running has spent that run, so cannot break until the cooldown ends.
- A plain hit that lengthens a Super's stun past the raised cooldown leaves that last part breakable.
- Echo, Treenoc and Wispera primaries root, and a root refuses the break.
- A knockout ends the hero's run (`death.ts`, one `runEnded` with reason interrupted), with the switches on or off.
- The view's `runBreakReady(id)` is the sim's own test (`runBreakReady` in `arcade/run.ts`, which `startRun` also
  uses): the Run tile says "Run: break free" and the fight line "Run breaks free" when a press would break the stun.

## Progress

- DONE slice: built switched off (both flags, tests, the computer opponent's break, the lock tool's `runTap` victim)
- DONE slice: SIM_VERSION 192 assembled with rests-slows-and-wall-shots-right-1228: goldens re-recorded, pins re-measured, and a
  first-guess 2v2 life re-fit of Ishimi, Brazgor, Vortigal and Echo with 3v3 life unchanged (docs/BALANCE.md)
- DONE slice: second life step after the coordinator's 64-seed measurement: Quarrak only, 2v2 55.8 -> 50.5 % (team life -4.4 %,
  3v3 life unchanged) and 1v1 39.8 -> 41.2 % (`hpPm` 3796 -> 3872); Ishimi and Brazgor 1v1 moves accepted (docs/BALANCE.md)
- DONE slice: the final measurement and the balance baselines, recorded in docs/BALANCE.md and tests/fixtures/balance
- DONE slice: switch-on prepared without recordings: the knockout fix, both defaults on, tooltips, the Help Run line,
  docs and the tests that pinned the old values
- DONE slice: cues, shown only when the match's own flags make them happen: a speed streak on a boosted run (two still
  chevrons with reduced motion), a shard burst and BREAK FREE at a stun break, the "Run: break free" words, and the
  Training frame data's run length
- DONE slice: both flags checked on headless before measuring, with the switch-on checklist (below)
- DONE slice: the view read-out `runBreakReady`, one predicate shared with `startRun`; behaviour unchanged

## Checks with both flags on (2026-12-28, headless, on top of the stronger computer opponent, SIM_VERSION 189)

No bug that needs both flags was found, so no code changed.

- Fuzz (random and Hard computer plus extra Run presses; 1v1, 2v2, 3v3; all 26 released heroes): 6 seeds of 120
  matches, each about 4,700 runs and 350 breaks. No Super-stun break, stacked or over-long run, cooldown going back,
  run carried into a round, or snapshot/restore replay mismatch (mid-boost and mid-break included).
- Every hero against 94 states (idle, moving, each attack offset, charge, dash, wall, root, slow, haste, stun, KO,
  intro): 2193 runs, each ended within 150 ticks with a 250 tick cooldown. Zephra's secondary moves faster than a
  boosted run by its own motion.
- Both sides: same hero, same stun, same press on both teams gives identical Run state (26 heroes, 500 ticks).
- Every hero's Super (156 casts) with Run mashed: never broken. Replays of 1v1, 2v2 and 3v3 validate and play back.
- Computer against computer, 60 1v1 fights per level, Arcade rules, off then on (hits landed / fights with 0 hits /
  round time-outs / runs / breaks): Easy 6888/0/17/0/0 both ways; Normal 6410/0/4/426/0 then 6461/0/3/662/165;
  Hard 5800/0/2/502/0 then 5674/0/2/633/183. Every match finished.

Behaviour to watch when measuring (by design, not bugs): a held Super press can fire on the tick of a break; parry and
guard-break stuns can be broken; after a break the usual stun-immune window still runs, so the next hit does not stun;
the computer breaks on the first tick it may, with no reaction delay.

The older knockout bug (a hero knocked out with no partner stayed "running") is fixed: `deathSystem` calls `endRun`,
tested in `run.test.ts`. It also changes event streams with the switches off, so it moves with the re-record.

## Switch-on checklist

Done on this branch (items 1, 3, 4, 6, 9, 10): defaults on, the knockout fix, tooltips, docs, the Help line, tests.

Left at the switch-on (see Outcome for where each stands):

- The balance baselines (`pnpm balance:record`, 1v1 and team sizes), then the `docs/BALANCE.md` numbers.
- Check with real-game screenshots what follows the flags without edits: Help and Guide words, Training frame data,
  action bar ("Run: break free"), the BREAK FREE call-out, speed streak and chevrons.
- Who gets Run: Versus, World Tour, Daily, Survival, Online, Training, Tutorial, the demo match and a board fight played
  in the Arena. Not: an auto-resolved board fight (`boardFightSetup`) and the Classic chapters. Online peers must share
  the SIM_VERSION.

## Outcome

Shipped in SIM_VERSION 192, both parts on by default: the 3 s run at 1.2 times walking speed with a 5 s cooldown, the stun
break, and a knockout ending a run. The computer opponent breaks stuns on Normal and Hard, not on Easy. The cues, the "Run:
break free" words, the tooltips, Help and the Training frame data follow. Life was re-fit for Ishimi, Brazgor, Vortigal, Echo
and Quarrak (docs/BALANCE.md). The re-recorded 1v1 and 2v2 baselines are in tests/fixtures/balance, with their numbers in
docs/BALANCE.md.

Tests: `src/core/sim/systems/arcade/run-boost.test.ts`, `src/core/sim/systems/arcade/run-stun-break.test.ts`,
`src/core/sim/systems/arcade/run.test.ts`, `src/core/agents/scripted-ai/arcade-run.test.ts`, `src/game/fx/run-cue.test.ts`,
`src/game/hud/run-break.test.ts` and `tests/repo/help-words-match-rules.test.ts`.

Seen in real-game pictures from a temporary browser spec on the PC (not committed, 2026-12-29), for Pax and Fiara, with and
without reduced motion, at 1280x720 and 1920x1080: the stunned banner "Run breaks free" with the Run tile "Run: break free",
then "BREAK FREE" with shards and the tile "Running". Also seen: tooltips, Help, hero panels, the Snag rope and the rooted hero.

Not done:

- No measurement of part A alone, or of combo length off against on, is recorded; speeds 1.15 and 1.25 were not tried.
- Ishimi's and Brazgor's 1v1 moves are over the plan's 5-point limit and were accepted, being towards 50 % (docs/BALANCE.md).
