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
- DONE slice: both flags checked on headless before measuring, with the switch-on checklist (below)
- DONE slice: the view read-out `runBreakReady`, one predicate shared with `startRun`; behaviour unchanged, flags still off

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

Older bug, present with the flags off too (not fixed here): a hero knocked out with no partner to swap in keeps its
`runUntil`, `view.arcade().running(id)` stays true and no `runEnded` is sent until the next round (`death.ts` benches
it, `runTick` only runs for the controlled hero, `endRun` is only called by `tagEntrance`). With part A on, the speed
streak or the chevrons would stay on the knocked-out body (from reading the code, not seen in a browser). Fix at the
switch-on: `endRun(s, sink, id, RunEnd.interrupted)` in `deathSystem` (changes event streams, so it moves with the
re-record).

## Switch-on checklist

1. `src/core/flags.ts`: set `experimentalRunBoost` and `experimentalRunStunBreak` to true in `DEFAULT_SIM_FLAGS`.
2. `src/core/version.ts`: bump SIM_VERSION with the reason; add the note to `docs/DETERMINISM.md`.
3. `src/core/sim/systems/death.ts`: end the knocked-out hero's run (above), with a test.
4. `src/core/data/text-ids.ts` lines 146-147 (and `text-ids.test.ts`): the Run tooltips still say "for 5 s" and "7 s
   after the run ends"; change to 3 s and 5 s. `action-bar-tips.ts` shows them.
5. Re-record: every golden (`pnpm golden:record`; the flag bits are hashed, so Classic goldens move too) and the
   balance baselines (`pnpm balance:record`, 1v1 and team sizes).
6. Docs: `docs/FUN-DESIGN.md` 2.29, `docs/ARCHITECTURE.md` (250 and 350 ticks), `docs/ACCESSIBILITY.md` Run line.
7. Follows the flags without edits: Help and Guide words, Training frame data, action bar ("Run: break free"), the
   BREAK FREE call-out, speed streak and chevrons. Check them with real-game screenshots.
8. Who gets Run: Versus, World Tour, Daily, Survival, Online, Training, Tutorial, the demo match and a board fight
   played in the Arena (all go through `arcadeSetup` or spread `DEFAULT_SIM_FLAGS` with Arcade rules). Not: an
   auto-resolved board fight (`boardFightSetup`) and the Classic chapters (Classic rules have no Run). Online peers
   must share the SIM_VERSION.
9. Help line too long: "Run. " plus `RUN_BOOST_TEXT` in `src/ui/screens/help-guide.ts` is 102 characters, limit 100
   (`help.dom.test.ts`). Use 'Ranged heroes Run Away, melee heroes Run Towards, faster than walking. A direction stops it.'
10. Tests that fail with both defaults on (measured 2026-12-28: core and dom projects, then the repo and sim tests that
    use the default flags; the flags were restored after). Not run: the rest of `tests/repo`, `tests/lint`, e2e, browser.
    - Default-off or wire-bit claims: `flags.test.ts`, `match.test.ts`, `tester.test.ts`, `clock.test.ts`,
      `run-boost.test.ts`, `run-cue.test.ts`, `tests/repo/docs-claims-adr-0013-1218bq.test.ts` (ADR-0013 says every
      typed flag defaults off).
    - Old Run numbers or rules: `run.test.ts`, `run-boost.test.ts`, `arcade-observation.test.ts` (new `runBreak`
      field), `run-refusal.dom.test.ts` (a stunned press now breaks; a second press in the first 15 ticks no longer stops).
    - Goldens (re-record): `replay.test.ts`, `tests/repo/arcade-magic-golden.test.ts`,
      `arcade-assist-ai-dark.test.ts`, `arcade-moves-coverage.test.ts`.
    - Fights that play out differently (re-pin): `arcade-footsies-match.test.ts`, `arcade-moth.test.ts`,
      `arcade-tags.test.ts` (9 to 10 tags), `arcade-trap-flag-matrix-match.test.ts` (flutter plants 33 to 1, its other
      checks pass), `every-move-draws.dom.test.ts` (no `hazardHit` any more, no faults),
      `tests/repo/fun-metrics.test.ts`.
    - `result-damage-real-fight.dom.test.ts`, the overkill case: trap drips send no damage event and are now 4.2 % of
      one side's loss (limit 3 %; same total as with the flags off). Pick another seed or widen the share.

