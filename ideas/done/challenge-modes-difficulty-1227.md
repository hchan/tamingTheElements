---
status: done
added: 2026-12-27
priority: medium
sim: no
size: S
---
# How hard are Daily Challenge, Ladder, Survival and the Bonus Stage?

## Problem

The difficulty check of 2026-12-27 (ideas/done/tour-survival-difficulty-recheck-1227.md) measured only the World Tour stages and Survival
runs as a whole. The Daily Challenge, the Ladder, the Bonus Stage and Versus Survival had no numbers per fight.

## Files

- `tools/sim/tour-modes-cli.ts` (new read-only runner; this measurement changed no game code or data)

## Test

A failing test for any fix in mode numbers outside src/core; none when nothing is changed.

## Acceptance

Wins per fight number and run length for each mode, built exactly as the game builds them; every broken fight either fixed in the app
layer with a test, or written down here with one recommendation.

## Outcome

No mode has a fight nobody can win. The Ladder had a sharp step at rung 7 (since eased, see the decisions below), and the Bonus Stage is
very likely a gold medal for anyone who tries. All numbers here are from before the Ladder change.

### What the modes are (from the code)

| Mode | Opponent | Level and handicap | Life carried | Win |
|---|---|---|---|---|
| Daily Challenge | one hero per date, 1v1, stage element fixed by date | one of five twists per date | none | best of 3, retry any time |
| Ladder | 20 fixed foes per season, 1v1, same seed on each retry | rungs 1-6 easy, 7-14 normal, 15-20 hard; even | none | up 1 on a win, down 1 on a loss, never below 1, 7 or 15 |
| Survival | a new foe each round, 1v1 | rounds 1-15 easy, 16-35 normal, 36+ hard; even | after a win, into round 1 of the next match | ends on the first loss |
| Bonus Stage | 10 targets, 20 s, after Tour wins 3, 6 and 9 | none | none | medal at 500, 1000, 1500 points; no penalty |

Versus Survival (with stage choice) is no longer in the game: the Versus entry was removed (`4efe6cd497`), and `beginSurvival` is only
called by its tests. So it was not measured.

### Method

All fight numbers are measured, headless, on main with the super moves of 2026-12-27. Players are bots and stand in for people only
roughly: `masher` walks at the foe and taps both attacks, `easy` and `hard` are the scripted AI on the player's side. 24 lead heroes.
No fight was a draw or stuck. Commands: `tour-modes-cli.ts daily`, `ladder`, `survival` (`--seeds=2`).

### Daily Challenge, 14 dates from 2026-12-27, wins of 24 leads

| Date | Twist | masher | easy | hard |
|---|---|---|---|---|
| 12-27 | gentle foe | 23 | 20 | 23 |
| 12-28 | tougher foe | 3 | 0 | 16 |
| 12-29 | gentle foe | 22 | 15 | 21 |
| 12-30 | gentle foe | 23 | 17 | 24 |
| 12-31 | tougher foe | 6 | 0 | 8 |
| 01-01 | tougher foe | 4 | 0 | 15 |
| 01-02 | fair fight | 1 | 0 | 11 |
| 01-03 | you have the edge | 15 | 5 | 22 |
| 01-04 | tougher foe | 2 | 0 | 7 |
| 01-05 | fair fight | 2 | 0 | 14 |
| 01-06 | you have the edge | 8 | 0 | 18 |
| 01-07 | foe has the edge, but is easy | 21 | 14 | 24 |
| 01-08 | fair fight | 7 | 0 | 12 |
| 01-09 | you have the edge | 8 | 1 | 23 |
| all (of 336) | | 145 | 72 | 238 |

The swing between dates is large and follows the twist, which the card names before the fight. `fair fight` (Normal) was about as hard as
`tougher foe` (Hard): hard bot 37 of 72 against 46 of 96.

### Ladder, season 2026-S4, wins of 24 leads per rung

| Rung | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| masher | 19 | 23 | 23 | 21 | 19 | 23 | 1 | 3 | 1 | 0 | 7 | 1 | 0 | 0 | 4 | 2 | 3 | 3 | 2 | 4 |
| easy | 6 | 10 | 16 | 8 | 13 | 11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 1 | 0 |
| hard | 24 | 24 | 24 | 24 | 24 | 24 | 15 | 14 | 10 | 13 | 14 | 14 | 12 | 16 | 13 | 11 | 13 | 15 | 15 | 10 |

- Rung 6 to 7 is the only sudden jump (masher 23 to 1, hard 24 to 15). The next season (2027-S1) has it too: rung 6 to 7, masher
  23 to 1, hard 24 to 7. It is where the foe turns Normal, the same step as World Tour stage 4 and Survival round 16.
- Because a loss never drops below rung 7, a player who gets there cannot go back to easy foes for the rest of the season.
- From rung 7 up the Ladder is flat: rungs 15-20 (Hard) are no harder than 7-14 (Normal) for the hard bot (77 of 144 against 108 of 192).
- Rung 1 of 2027-S1: 24, 11, 24, so the low first rung of 2026-S4 comes from that season's foe, not from the mode.

### Survival, 48 runs per bot, wins / fights reached

| Rounds | masher | easy | hard |
|---|---|---|---|
| 1 | 42/48 | 17/48 | 48/48 |
| 2-5 | 151/161 | 25/40 | 180/183 |
| 6-10 | 120/133 | 5/6 | 220/221 |
| 11-15 | 78/82 | 5/5 | 214/217 |
| 16 | 0/15 | 0/1 | 26/41 |
| 17 | none | none | 11/26 |
| 18-19 | none | none | 1/12 |

Wins per run: masher mean 8.1, median 7, best 15; easy mean 1.1, median 0 (31 runs with none), best 15; hard mean 14.6, median 16, best 18.
The wall at round 16 was already recorded by the earlier check. The `easy` bot's weak round 1 is not a harder first fight: only its
stronger leads get further.

### Bonus Stage (from the code, not played)

- It cannot be failed in any way that costs something; doing nothing gives no medal.
- Smashing all 10 targets is always Gold (1600 to 1900 points). Clicking 10 still buttons is estimated to take 4 to 8 s of the 20 s.
  With the keyboard, focus moves to the next target after each one.
- The Air version never appears: a Tour has wins 3, 6 and 9 only (Ice, Earth, Fire).
- Medals are a saved tally only; nothing in the game reads them.

### Decisions (2026-12-27)

1. Ladder: built. Rungs 7 and 8 now give the player the edge, as World Tour stage 4 does, and the card says "You up", because the step
   from rung 6 was far the biggest on the Ladder and a player cannot drop back below rung 7. Numbers after the change:
   ideas/done/ladder-rung7-step-1227.md.
2. Bonus Stage: closed, not built. It is a reward round with no penalty, and the shorter timer that was suggested (about 8 s) is an
   estimate nobody has tried.

Not checked: a person playing, anything in a browser (also holding Enter in the Bonus Stage), more than two Ladder seasons, Daily dates
after 2027-01-09.
