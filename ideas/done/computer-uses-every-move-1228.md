---
status: done
added: 2026-12-28
priority: medium
size: small
sim: yes
---
# The computer opponent on Hard hits instead of stepping in and out, uses every hero's first move, and rarely attacks where it cannot hit

## Goal

Measure the computer on Easy, Normal and Hard, 1v1 and 2v2, for the 24 released heroes: which moves it uses, how long it idles while able to act, and how many attacks cannot hit. Measured 2026-12-28 on main 8e0a9b0647 (headless, computer on both sides, launcher flags). Not a win-rate run.

## Files

- `src/core/agents/scripted-ai/arcade-sharper.ts` (new: four of the five rules, their switches and the measuring override)
- `src/core/agents/scripted-ai/arcade-first-move.ts` (new: the first-move rule)
- `src/core/agents/scripted-ai/arcade.ts` (calls the rules)
- `src/core/agents/scripted-ai/arcade-ai-knobs.ts` (the five `ARCADE_AI_*_ON` constants and their distances)
- `src/core/agents/scripted-ai/index.ts` (passes the switches to a new agent)
- `src/core/agents/scripted-ai/arcade-sharper.test.ts` (new)
- `tools/sim/ai-knob-override.ts` (the five names in `TTE_AI_KNOBS`)
- `tools/sim/run-match-sim.ts` (applies them)
- `tests/repo/ai-knob-sharper.test.ts` (new)
- `src/core/agents/scripted-ai/arcade-stand-still.test.ts` (measures the older rules with these five off)
- `src/core/agents/scripted-ai/arcade-footsies-match.test.ts` (Hard stream hash)
- `src/core/agents/scripted-ai/arcade-moth.test.ts`, `src/core/agents/scripted-ai/arcade-tags.test.ts`, `src/core/agents/scripted-ai/arcade-trap.test.ts` (pins moved by the five rules)
- `src/core/version.ts`, `docs/DETERMINISM.md`, `docs/design/archon-magic.md`, `docs/REPO-MAP.md`, `tests/fixtures/replays/` (SIM_VERSION 189)
- `src/core/sim/arcade-numbers.ts`, `src/core/sim/arcade-numbers.test.ts`, `src/core/sim/arcade-numbers-team-life.test.ts` (Ouroth and Morblass)
- `src/game/app/result-damage-real-fight.dom.test.ts`, `tests/repo/fun-metrics.test.ts` (pins moved)
- `tests/fixtures/balance/arcade-baseline.json`, `tests/fixtures/balance/arcade-2v2-baseline.json`, `docs/BALANCE.md`
- `ideas/done/restored-effects-flash-safe-1228.md`

## Progress

Sample: 1248 fights (8 opponent offsets x 3 levels x 1v1 and 2v2), 3,699,131 ticks, fight cap 3000 ticks. The probe was a scratch script and is not committed.

| Measure | Easy | Normal | Hard |
|---|---|---|---|
| Eligible time in stretches of 2 s or more with no attack, inside a 128 px box | 9.8% | 3.3% | 11.9% |
| Attacks that could not hit (estimate: ray or box test) | 0.6% (97/15728) | 7.1% (2269/31959) | 9.4% (2749/29328) |

- Primary uses E/N/H (ready 95-100% of the time): Fiara `fire-heal` 1/5/3, Ishimi `circus-of-slime` 3/22/18, Morblass `ice-blast` 1/8/8, Pax `adrenaline` 2/8/58, Rokcore `rock-armour` 0/6/8. Their other ability is used hundreds to thousands of times.
- Every other move of every released hero is used on Normal and Hard (ability, Super, trap, weather, guard, dash, tag, assist, elemental, cleanse). Bench heal: never only for Echo and Morblass (Normal) and Rokcore (Hard), probably situational. Easy never using Super, elemental, cleanse, run, assist and bench heal is on purpose.
- Longest idle stretches (ticks, 50 per second): Nykra Hard 1000 (some still), 600 pacing with 155 turns; Vortigal Hard 671; Pax Hard 575 pacing, 261 turns; Brazgor Hard 494 pacing; Umbrel Normal 483 still; Zephra Normal 438 still; Kindrel Normal 419 into a wall. Hard idle share by hero: Nykra 47%, Abyssor 41%, Vortigal 31%, Brazgor 29%, Durrok 27%.
- Attacks that could not hit, worst: Kindrel `ember-bite` 32% of 3279 (Hard 48%), Glimmaw `lure-orb` 27% of 2801, Abyssor `abyssal-pull` 16% of 749, Cyclonius `wind-cone` 14% of 6318, Glimmaw `abyss-flash` 14%. Lunging moves read 8% but the test ignores the lunge, so they are not counted as findings.

Findings, most visible first:

1. Hard melee fighters step in and out of each other and do not attack. `arcade.ts:371-374` and `arcade-ai-wall.ts:41-44` step apart as soon as boxes overlap; the melee range rule (`attack.ts:72-76`, corner to corner) only reads "in range" when they overlap deeply. Traced tick by tick (Pax against Brazgor): 4 ticks in, 4 ticks out, for 11 s. Certain. Trial on 104 Hard fights with both Hard wall-hold and step-apart switched off for melee-capable heroes: idle share 10.6% to 1.5%, ability uses +19%. The step-apart switch alone changes nothing (10.4%), so both places matter.
2. The computer has no rule that presses the first move of five heroes. `attack.ts:93` (`primaryInRange`) is false for buff, heal and debuff primaries, `arcade-kit.ts:68` has no press for them (a heal is only held back), and `index.ts:186` offers a shot only for `range`. The balance bot in tools/sim does press them, so balance figures assume moves the game's computer does not make. Certain.
3. Kindrel bites the air above or below the foe. `attack.ts:76` (`melee-range-axes`) does no vertical check in the same column: samples show a foe 256-373 px below. Certain on the cause; why Easy shows 0% is not explained.
4. Shots from far out of reach or off the line: the computer ignores `hoverStopPx` (`index.ts:50-61` drops it), so `abyssal-pull` (stops at 280 px) and `lure-orb` (360 px) are fired at 540-1320 px; a ranged secondary is pressed whenever ready (`attack.ts:102`, `secondaryPrecondition` returns true), so `wind-cone` goes out 110-170 px off line. Certain.
5. A Normal or Hard ranged hero can stand still for 8 s or more. `arcade-ai.ts:131-134` removes the step towards a foe 500-760 px away; when the base AI asked for no other step nothing replaces it, and only the 400-tick stale rule (`arcade.ts:425`) ends it. One trace (Umbrel against Kindrel, who was stuck on rock). Likely.

Seen and not traced: Easy idle for Pax, Echo, Abyssor, Ishimi (19-22%); Kindrel pressing into a wall (likely the rock cases already listed in computer-opponent-stands-still-1227).

Each fix changes computer behaviour in the simulation (SIM_VERSION bump, goldens, balance check).

The five fixes were built switched off, measured, and then switched on (2026-12-28). None of the older knobs (`buffWalk`, `wallReach`, `snagRoom`, `rockRoom`) covered any of them.

- DONE slice: `clinchStrike`: Hard strikes with a ready melee move that lands instead of stepping apart in the open field (live since SIM_VERSION 189)
- DONE slice: `firstMove`: buff, heal, ring and slowing first moves are pressed on their moment, on Easy less often (live since SIM_VERSION 189)
- DONE slice: `strikeReach`: no melee press whose real box cannot reach; `melee-range-axes` is untouched (live since SIM_VERSION 189)
- DONE slice: `shotReach`: no shot that stops short or flies off every line, and a hero whose first shot stops short walks in (live since SIM_VERSION 189)
- DONE slice: `lineStep`: a ranged hero left standing off the foe's line steps onto it (live since SIM_VERSION 189)

Measured on the same 1248 fights (cap 3000 ticks), knobs on both sides, each cell Easy / Normal / Hard. "Four" is all without `lineStep`.

| Arm | Idle % | Cannot hit % | Hits |
|---|---|---|---|
| off | 9.8 / 3.3 / 11.9 | 0.6 / 7.1 / 9.3 | 17469 / 27302 / 24463 |
| clinchStrike | 9.8 / 3.3 / 2.8 | 0.6 / 7.1 / 8.4 | 17469 / 27302 / 27676 |
| firstMove | 9.9 / 3.2 / 11.5 | 0.5 / 7.2 / 9.3 | 17857 / 27434 / 24754 |
| strikeReach | 9.8 / 3.2 / 12.5 | 0.5 / 5.3 / 7.2 | 17509 / 27751 / 24752 |
| shotReach | 10.0 / 3.7 / 12.7 | 0.2 / 3.2 / 4.0 | 17537 / 27250 / 24449 |
| lineStep | 9.8 / 3.1 / 11.8 | 0.6 / 6.9 / 9.2 | 17469 / 27247 / 24480 |
| four | 10.0 / 3.8 / 3.8 | 0.1 / 0.9 / 1.4 | 17888 / 28054 / 28092 |
| all five | 10.0 / 3.0 / 3.3 | 0.1 / 0.9 / 1.5 | 17888 / 28124 / 28276 |

First-move uses in those fights, off, then all five: Fiara 1/5/3, 28/40/44; Ishimi 3/22/18, 109/145/145; Morblass 1/8/8, 82/208/225; Pax 2/8/58, 98/134/131; Rokcore 0/6/8, 61/84/94. Nearly all of it comes from `firstMove`.

Wins (rough signal, not a balance run): knobs on one side only, the foe with none, cap 15000 ticks, 192 fights per level per arm. One standard deviation is about 7 wins, so only Hard with four or five knobs is clearly beyond noise.

| Arm | Wins Easy / Normal / Hard |
|---|---|
| off | 90 / 76 / 80 |
| clinchStrike | 90 / 76 / 90 |
| firstMove | 95 / 84 / 78 |
| strikeReach | 93 / 78 / 82 |
| shotReach | 89 / 88 / 83 |
| lineStep | 90 / 79 / 83 |
| four | 98 / 87 / 109 |
| all five | 98 / 91 / 113 |

Wins per hero, 24 fights per hero per arm (all levels, 1v1 and 2v2; far too few to rank heroes), in the order off, clinchStrike, firstMove, strikeReach, shotReach, lineStep, all five:

abyssor 4/6/4/4/5/4/7; brazgor 11/8/11/10/11/11/12; curomo 19/21/19/19/21/19/21; cyclonius 12/12/12/11/14/12/14; durrok 8/9/9/6/10/8/7; echo 13/14/13/12/13/13/13; fiara 11/11/9/11/11/12/11; glimmaw 13/13/13/12/12/12/15; hyalia 7/7/7/7/8/8/7; ishimi 9/9/14/9/11/9/14; kindrel 12/10/12/15/12/12/15; lavax 2/2/2/3/3/2/5; morblass 8/7/12/9/8/9/12; nykra 15/14/15/13/15/15/12; ouroth 12/13/12/15/12/12/13; pax 12/14/12/14/12/12/16; quarrak 7/7/7/7/9/8/11; rokcore 9/9/8/9/7/8/9; sindarosa 10/12/10/11/12/9/12; treenoc 12/13/12/13/12/12/16; umbrel 12/12/13/12/13/16/19; vortigal 9/11/10/11/9/9/14; wispera 8/11/8/9/8/8/11; zephra 11/11/13/11/12/12/16.

What each level gets: Easy hardly changes apart from more first moves. Normal stops most attacks that cannot hit. Hard stops the stepping in and out and is clearly stronger.

Recommended: all five together. `strikeReach` and `shotReach` alone make the computer idle a little more, because it no longer swings at nothing. `clinchStrike` wins that back on Hard and `lineStep` on Normal (four 3.8%, five 3.0%, off 3.3%).

Balance tools: `tools/sim/run-match-agents.ts` has its own separate base bot (own chase, and it already presses buff, heal and ring first moves), then runs the same `ArcadeTactics` from `src/core`. So `TTE_AI_KNOBS` reaches a balance run for all five, but `firstMove` shows less there than in the game.

Not proven: balance, play against a human, how it looks in the game. The distances and tick counts in `arcade-ai-knobs.ts` are estimates. The wall tests also passed with `clinchStrike` alone and with all five on (temporary copies of `arcade-wall.test.ts`).

- DONE slice: all five constants are true, SIM_VERSION 189, goldens and the Hard stream hash re-recorded, `docs/REPO-MAP.md` names the two new files. Goldens that changed in more than the version: arcade-1v1, arcade-roster24-b2, arcade-roster24-b3.
- DONE slice: balance measured with the rules off and on (64 seeds, 1v1 and 2v2), Ouroth and Morblass adjusted, the 1v1 and 2v2 baselines re-recorded ([docs/BALANCE.md](../../docs/BALANCE.md)), and two Hard fights looked at in the real game.

Rocks and `lineStep` (fixed, still SIM_VERSION 189): the first version walked a hero onto a line a rock cuts. There every shot is dropped (`slide`, `rockOnLine`), so Hyalia (Normal, seed 1, standing player) stood with both moves ready, cast its weather 386 ticks later than without the rule (that cast is what clears the rocks) and landed 0 hits in 50 s instead of 8. Now the step is not taken when a rock lies between the foe and the spot the walk ends on, and the fight is back to 8 hits.

Fights against a standing Fiara, 24 heroes, 10 seeds each, 50 s, 240 fights per level. Off is the other four rules without `lineStep`:

| level | hits off / first version / fixed | fights with 0 hits off / first version / fixed |
| --- | --- | --- |
| Easy | 10234 / 10234 / 10234 | 1 / 1 / 1 |
| Normal | 12587 / 12882 / 12897 | 0 / 1 / 0 |
| Hard | 12665 / 13196 / 13099 | 1 / 0 / 1 |

Known limit: the same fight on Hard (Hyalia, seed 1) still ends with 0 hits, as it does without the rule (the first version landed 20 there). Behind a rock the older rules do not get to a clear line in time; that is not a `lineStep` fault.

Known limit: Cyclonius on Normal lands fewer hits with the rule (275 off, 226 with it, 10 fights, none without a hit). The rock test does not change that, so it has another cause, not looked into. On Hard (standing Fiara, 10 seeds, 50 s) it lands 246 hits with all five rules off and 280 with all five on. It often retreats to the far wall early in the fight either way: the older zoning rules do that.

## Outcome

The five rules are live in SIM_VERSION 189, on by default. On Hard the computer lands about 16% more hits in the 1248 sample fights and stands idle 3.3% of the time instead of 11.9%; attacks that cannot hit fall from 9.3% to 1.5% (Normal 7.1% to 0.9%).

- Balance: Ouroth and Morblass went over or close to 60% in 1v1, so Ouroth's 1v1 life and Morblass's Super damage were lowered a little. Numbers in [docs/BALANCE.md](../../docs/BALANCE.md).
- Real game, Hard, player standing still (headless pictures on the PC, looked at, not kept): Durrok walks in and keeps hitting, 550 to 254 life in 12 s. Cyclonius backs off to the far wall and lands one hit in the same time, as it does without the rules.
- Tests: `src/core/agents/scripted-ai/arcade-sharper.test.ts`, `tests/repo/ai-knob-sharper.test.ts`.
- Not proven: play against a human, 3v3, and the Hard and full-roster balance baselines.
