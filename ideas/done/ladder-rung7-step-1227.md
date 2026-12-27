---
status: done
added: 2026-12-27
priority: medium
sim: no
size: S
---
# Ladder rungs 7 and 8 give you the edge, so the step up is smaller

## Problem

Measured in ideas/done/challenge-modes-difficulty-1227.md: from rung 6 to 7 the foe turns Normal and the `masher` bot goes from 23 to 1
win of 24, the `hard` bot from 24 to 15. A loss never drops below rung 7, so a player who gets there cannot go back to easy foes.

## Files

- `src/game/app/climb-model.ts`
- `src/game/app/tour-challenges.ts`
- `tools/sim/tour-modes-cli.ts`
- `docs/REPO-MAP.md`
- `ideas/done/challenge-modes-difficulty-1227.md`

## Plan

Rungs 7 and 8 get the player edge ("You up"), as the first Normal stage of World Tour does, and the Challenges card says so.

## Test

The Ladder pick for rungs 6, 7, 8, 9 and 15, and the card text at rung 7 against rung 9.

## Acceptance

The edge is in the pick on rungs 7 and 8 only, the card says so (also after a loss that lands there), and rungs 7 and 8 are measured again.

## Outcome

Done. `climbYouUp` in climb-model.ts names rungs 7 and 8, `ladderFight` puts `handicap: 'player-up'` in the pick there (no key on
other rungs), and the Challenges card reads "Rung 7 of 20, You up." on those rungs. The card shown after a loss onto rung 8 or 7 says so,
and the next fight gets the edge. A Ladder fight has no Restart or Rematch: a retry is the Ladder button, which builds the fight again.

Measured headless with `tools/sim/tour-modes-cli.ts ladder` (24 lead heroes, wins of 24; "before" is `--handicap=even`, and for 2026-S4
the run in the challenge-modes idea). Players are bots, not people.

| Season, rung | masher before -> after | easy before -> after | hard before -> after |
|---|---|---|---|
| 2026-S4, 6 (unchanged) | 23 | 11 | 24 |
| 2026-S4, 7 | 1 -> 9 | 0 -> 0 | 15 -> 20 |
| 2026-S4, 8 | 3 -> 5 | 0 -> 0 | 14 -> 18 |
| 2026-S4, 9 (unchanged) | 1 | 0 | 10 |
| 2027-S1, 6 (unchanged) | 23 | 12 | 24 |
| 2027-S1, 7 | 1 -> 5 | 1 -> 1 | 7 -> 13 |
| 2027-S1, 8 | 2 -> 5 | 0 -> 0 | 20 -> 24 |
| 2027-S1, 9 (unchanged) | 3 | 0 | 11 |

The step is smaller, not gone. Rung 7 is still much harder than rung 6 for the weak bots (`easy` wins nothing or once, with or without
the edge), and there is now a step from rung 8 to rung 9 where the edge ends (hard bot 18 to 10 and 24 to 11).

Not checked: a person playing, anything in a browser (the card text is tested in happy-dom only), other seasons.
