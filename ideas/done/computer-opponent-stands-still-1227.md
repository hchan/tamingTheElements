---
status: done
added: 2026-12-27
priority: high
class: bug
---
# The computer opponent keeps fighting instead of standing still

Measured in ideas/done/computer-opponent-stuck-check-1227.md, cases 2 to 5:

- Echo and Pax stand still for up to 38 s (Ishimi and Morblass too, against a passive opponent): `chooseMovement` never walks a hero whose first ability is a buff.
- Hard heroes holding a cornered opponent can press into the wall without attacking (Ouroth 71 s, Brazgor).
- The step away after Snag can walk into the side wall.
- Hyalia paces behind a rock on the earth stage and never hits; cause traced below.

The fixes change computer play, so they move balance and recorded fights. Prepare them switched off first, measure 1v1 and 2v2, then switch on in one step.

## Prepared, switched off (history; on since SIM_VERSION 185)

Four rules in `src/core/agents/scripted-ai/arcade-stand-still.ts`, each behind its own constant in `arcade-ai-knobs.ts`, all false. They draw no random number and keep no memory, so with them off every command is as before.

| Switch | Override name | What it does |
| --- | --- | --- |
| `ARCADE_AI_BUFF_WALK_ON` | `buffWalk` | A hero whose first ability neither shoots nor strikes, with nothing to press and nowhere to walk, walks to where its second ability lands (a strike: into press range; a shot: onto the row or column, and in from beyond 480 px). Dodges, traps and rock slides run after it as usual. |
| `ARCADE_AI_WALL_REACH_ON` | `wallReach` | Hard only. The old press test compares top-left corners, so beside a cornered foe it never passed and the hero only walked. Now it strikes when the strike's real box reaches, holds in reach while cooling, never backs out of reach or presses into a wall, and walks in when out of reach. |
| `ARCADE_AI_SNAG_ROOM_ON` | `snagRoom` | The step apart before a Snag takes the shortest way out that fits when the wall blocks the usual side. |
| `ARCADE_AI_ROCK_ROOM_ON` | `rockRoom` | The walk round a rock skips a side the hero does not fit through; with no side left it stops walking into the rock and shoots on. |

Single cases, 2500 ticks (snagRoom: 3000), off then on:

- buffWalk: Echo against Sindarosa behind a rock (Hard) 0 then 46 hits; Pax against Echo (Hard) 3 then 11, and 27 with all four on; Ishimi against Fiara (Easy) 0 then 24; Morblass against Fiara (Easy) 1 then 18.
- wallReach (Hard, foe in the corner): Ouroth against Zephra 0 then 55 hits, longest press in place 2046 then 169 ticks; Brazgor against Quarrak 0 then 24 hits, 1958 then 0 ticks; Nykra against Fiara 2 then 33 hits, 835 then 0 ticks.
- snagRoom: Treenoc against Nykra (both computer, Easy) pressed into the side wall for about 350 ticks at 2474; with it on there is no such stretch.
- rockRoom: Hyalia against Fiara, earth stage, Normal 0 then 8 hits, attack presses 6 then 70. On Easy and Hard she presses (26 and 67) but still lands nothing.

Smaller rerun of the original measurement (24 heroes, 4 stages, 3 levels, one foe each, 2500 ticks a match), stretches of at least 3 s, all four off then all four on:

| | Stands idle | Stuck pressing | No progress |
| --- | --- | --- | --- |
| 1v1, 1440 matches (computer, standing player, behind two rocks, in a corner) | 958 then 688 (5898 s then 3205 s) | 450 then 321 (3280 s then 2106 s) | 364 then 163 (4910 s then 1842 s) |
| 2v2, 576 matches (computer, standing player) | 168 then 101 (965 s then 406 s) | 157 then 124 (1113 s then 770 s) | 75 then 37 (1041 s then 462 s) |

By hero, 1v1 seconds idle: Pax 1943 then 427, Echo 1324 then 431. Seconds stuck: Ouroth 348 then 120, Nykra 325 then 51, Vortigal 238 then 66, Durrok 260 then 88, Brazgor 583 then 367. Hyalia hardly changes (456 then 476 idle).
Slightly worse: Pax 0 then 70 s stuck, Echo 0 then 12, Morblass 0 then 19, Rokcore 7 then 38, now that they walk; Normal level stuck 538 then 566 s.

**Hyalia, cause:** on the earth stage the gaps above and below the centre rock are about 150 px and she is 160 px tall, so she cannot pass. The walk picked the nearer side by her current row, ran into the dead end, picked again, and dropped every shot as wasted on the rock.

Not fixed by these switches:

- The rock gap itself: a full cure for Hyalia is a wider gap or a smaller rock in the sim, its own change.
- Easy and Normal heroes pressing against a cornered foe, since the wall hold is Hard only (Abyssor against Nykra, Normal, 33 s).
- Long stretches left on the earth stage: Durrok against Lavax and against Morblass, Vortigal against Treenoc (Hard, 38 to 39 s).
- A ranged hero in a stale fight still walks at its foe (an older rule), also into a foe pinned at a wall. With buff heroes now walking this shows a little more: in the WALL-3b duel (Rokcore against an idle foe, Hard, seeds 1 to 100) the boxes overlap in 0.12% of the ticks after a wall (0.02% with the rules off), and 4 seeds (1, 9, 73, 85) are over that test's bounds (1 seed before).

### Balance run with all four on

`TTE_AI_KNOBS=buffWalk,wallReach,snagRoom,rockRoom corepack pnpm balance:pc` (or `balance:compare`, `sim:match`); name fewer to measure one alone. The report prints the names. `balance:record` refuses the override.

The balance tool's own computer player already walks any hero with a strike towards the foe, so Echo and Pax move less there than in the game.

### Switching on

1. Balance run as above, 1v1 and 2v2, inside the usual band.
2. Set the four constants to true and bump `SIM_VERSION` with its reason.
3. Re-record goldens, agent digests and baselines, with the reason in the commit.
4. In `arcade-stand-still.test.ts` turn the pin of the shipped values to true and give the "off" runs explicit false values; in `tests/repo/ai-knob-stand-still.test.ts` drop the case that compares forced with shipped.
5. Remove the four rows from `docs/design/dark-flags.md`, add the row under `docs/qa-regressions/` if the owner reported it, and move this file to done.

## Files

- src/core/agents/scripted-ai/arcade-ai-knobs.ts
- src/core/agents/scripted-ai/arcade-stand-still.ts
- src/core/agents/scripted-ai/arcade-stand-still.test.ts
- src/core/agents/scripted-ai/arcade.ts
- src/core/agents/scripted-ai/arcade-movement.ts
- src/core/agents/scripted-ai/arcade-evasion.test.ts
- src/core/agents/scripted-ai/arcade-wall.test.ts
- src/core/agents/scripted-ai/arcade-kit-usage.test.ts
- src/core/agents/scripted-ai/arcade-moth.test.ts
- src/core/agents/scripted-ai/arcade-trap-flag-matrix-match.test.ts
- src/core/agents/scripted-ai/arcade-trap-rules-wiring.test.ts
- src/core/sim/arcade-numbers.ts
- src/core/sim/arcade-numbers-team-life.test.ts
- src/core/sim/systems/arcade/meter.test.ts
- src/core/version.ts
- src/game/app/tour-opening-damage.test.ts
- tests/repo/ai-knob-stand-still.test.ts
- tests/repo/fun-metrics.test.ts
- tests/repo/tools-sim-fun-report-audit-1218x.test.ts
- tools/sim/ai-knob-override.ts
- tests/fixtures/replays/arcade-roster24-b1.replay.json
- tests/fixtures/balance/arcade-baseline.json
- tests/fixtures/balance/arcade-2v2-baseline.json
- docs/ABILITY-AUDIT.md
- docs/BALANCE.md
- docs/DETERMINISM.md
- docs/design/archon-magic.md
- docs/design/dark-flags.md

## Outcome

Done: the four rules are on since SIM_VERSION 185. Test: `src/core/agents/scripted-ai/arcade-stand-still.test.ts` (each rule's case with the switch off, then on; the shipped values are on).

Balance, measured before the switch at 64 seeds: 1v1 largest move Ishimi -4.9 points; 2v2 all within 5 points.

Re-recorded baselines (PC, SIM_VERSION 185): 1v1 largest move from SIM 184 is Ishimi -4.6 points, and every hero is inside 40-60% (42.5 to 58.3%).

The first recording had Treenoc at 39.2% (40.1% before), under the 40% floor of `tests/repo/balance-gate.test.ts`: the measurement before the switch compared moves with a 5-point tolerance and did not check the floor. His 1v1 life went up inside SIM 185 (`hpPm` 6789 -> 6987, `ARCADE_2V2_LIFE_PM` 706 -> 686, so 2v2 and 3v3 life and the 2v2 baseline are unchanged); he is now 42.5% in 1v1 ([docs/BALANCE.md](../../docs/BALANCE.md)).

Seen after the switch:

- Tour stage 1: a buff hero in the computer's seat now walks in, so a defending Easy bot takes a mean 31.8 damage in the first 6 s over 8 seeds (23.6 before), 34.3 over 64 seeds (31.3 before).
- The Arcade Hard and full-roster baselines (`arcade-hard-baseline.json`, `arcade-full-baseline.json`) were not re-recorded or measured.

Not fixed: the list under "Not fixed by these switches" above, and the few extra "stuck" seconds for Pax, Echo, Morblass and Rokcore now that they walk.
