---
status: done
added: 2026-12-29
priority: medium
sim: no
class: qa
---
# Do World Tour, Survival, the Ladder and the Daily Challenge stay fair under the SIM 192 rules?

## Problem

SIM 192 changes hero life, the Run boost and stun break, and lets area moves hit minions. 1v1, 2v2 and 3v3 hero balance is covered
elsewhere. The solo modes have not been measured with these rules.

## Files

- `tools/sim/level-order-cli.ts` (new read-only runner for the difficulty level check)
- `tools/sim/tour-real-fights-cli.ts`, `tools/sim/tour-modes-cli.ts` (read-only runners, as in
  [tour-survival-difficulty-recheck-1227](tour-survival-difficulty-recheck-1227.md))

## Test

A failing test for any fault fixed outside the sim numbers; none when the measurement is fine.

## Acceptance

Same fights on main (SIM 191) and on the SIM 192 branches; a before and after table with sample sizes; any stage or rung that became
near impossible, trivial or out of order, any difficulty level out of order and any fight that never ends is written down here.

## Outcome (2026-12-29)

The solo modes are about as hard under SIM 192 as under SIM 191. No stage or rung became near impossible or trivial because of the new
rules and no fight never ends, so no game code, data or sim number changed.

Method: the same fights (teams, leads, seeds, player bots) on main `f28c5989b2` (SIM 191, "before") and on main plus the SIM 192 base
and the minion area hits (SIM 192, "after"). All numbers are measured, headless. Players are bots, not people: `masher` walks at the
foe and taps both attacks, `easy` and `hard` are the scripted AI on the player's side. Compare only before with after: main has moved
since the numbers recorded on SIM 183.

World Tour, fights won of 96 per stage and bot (24 teams x 4 seeds), before -> after:

| Stage | Level | masher | easy | hard |
|---|---|---|---|---|
| 1 | Easy | 65 -> 65 | 45 -> 45 | 96 -> 96 |
| 2 | Easy | 76 -> 76 | 54 -> 54 | 96 -> 96 |
| 3 | Easy | 80 -> 80 | 47 -> 46 | 96 -> 96 |
| 4 | Normal, You up | 5 -> 6 | 0 -> 0 | 93 -> 91 |
| 5 | Normal | 0 -> 0 | 0 -> 0 | 55 -> 61 |
| 6 | Normal | 0 -> 0 | 0 -> 0 | 71 -> 73 |
| 7 | Normal | 0 -> 0 | 0 -> 0 | 55 -> 63 |
| 8 | Normal | 0 -> 0 | 0 -> 0 | 59 -> 58 |
| 9 (Void) | Hard | 0 -> 1 | 0 -> 0 | 68 -> 74 |
| all (of 864) | | 226 -> 228 | 146 -> 145 | 689 -> 708 |

Every 95 % range of the change includes 0 (largest: hard bot, stage 7, -3 to +19 points). The idle player wins 0 of 24 at every stage
on both sides. Stage 8 rounds ending on time rose for the hard bot (0.06 -> 0.15 a round).

Ladder, seasons 2026-S4 to 2027-S3, 96 fights per rung and bot, fights won in percent (masher / easy / hard):

| Rungs | before | after |
|---|---|---|
| 1-6 (Easy) | 91.8 / 55.6 / 100 | 91.5 / 55.6 / 100 |
| 7-8 (Normal, You up) | 29.7 / 0.5 / 82.3 | 26.6 / 0.5 / 83.3 |
| 9-14 (Normal) | 8.0 / 0.0 / 71.4 | 6.6 / 0.2 / 69.6 |
| 15-20 (Hard) | 3.6 / 0.0 / 49.5 | 5.0 / 0.0 / 47.4 |

Survival, 96 runs per bot (24 leads x 4 seeds), wins per run:

| Bot | Mean before -> after | Median | Best | 95 % range of the mean change |
|---|---|---|---|---|
| masher | 7.4 -> 7.4 | 4 -> 5 | 16 -> 16 | 0.0 to +0.3 |
| easy | 1.3 -> 1.2 | 1 -> 1 | 15 -> 9 | -0.2 to 0.0 |
| hard | 16.5 -> 16.3 | 16 -> 16 | 26 -> 26 | -0.7 to +0.3 |

Daily Challenge, 28 dates from 2026-12-27, 672 fights per bot, before -> after: masher 266 -> 271, easy 127 -> 125, hard 546 -> 549.
No date moved by 6 or more of 24, and no date is at 0 for the hard bot (lowest 9 of 24 on both sides).

Ladder season and rung cells (24 fights each): 1 of 240 season, rung and bot cells moved by 6 or more, the hard bot on season
2027-S3 rung 20 (10 -> 4 of 24). Over 8 seeds (192 fights) the same foe gives 60 -> 52 wins (31 % -> 27 %), which is within noise at
that sample (estimate, about 9 points either way).

Order of stages and rungs (hard bot): World Tour stage 5 is harder than stage 6 on both sides, and stage 7 was harder than stage 8
before (55 against 59) but not after (63 against 58). On the Ladder, summed over the seasons, single rungs also swap places on both
sides; the largest new swap is rung 10 (65 of 96) being harder than rung 11 (71), 75 and 75 before, within noise (estimate).

Whole tours with continues, 96 runs per bot, runs that cleared stage 1 to 9, before -> after:

- masher: 92 88 85 82 76 47 5 0 0 -> 92 88 85 82 76 48 5 0 0
- easy: 88 87 79 63 42 18 0 0 0 -> 88 87 79 64 42 18 0 0 0

Difficulty levels, computer against computer in Versus 1v1, higher-level wins - lower-level wins of 192 (no draw, no stuck):

| Pair | before | after |
|---|---|---|
| Normal vs Easy | 190 - 2 | 190 - 2 |
| Hard vs Normal | 134 - 58 | 128 - 64 |
| Hard vs Easy | 192 - 0 | 192 - 0 |

No fight in any mode ended in a draw or ran into the runner's stop. The longest World Tour fight is 352 s (before 351), the longest
Ladder fight 325 s on both sides and the longest Daily fight 304 s (before 305).

Unchanged from before and not caused by these rules: the weak bots hit a wall where Normal begins (World Tour stage 4, Ladder rung 7).

Not measured:

- A person playing, and anything in a browser.
- `masher` and `easy` never press Run, and stun break is used by the computer only from Normal up, so nothing here says how much the
  new moves help a player who uses them.
- Minion area hits: no solo mode brings summons into a fight, so that change cannot act here.
- 3v3 hero numbers were still being tuned elsewhere; World Tour is 3v3, so a later life change there needs a new run.

Commands, each run on both commits: `tools/sim/tour-real-fights-cli.ts 4 tour|survival|runs out.json`,
`tools/sim/tour-modes-cli.ts ladder --season=<2026-S4|2027-S1|2027-S2|2027-S3>`, `tools/sim/tour-modes-cli.ts daily --dates=28`
and `tools/sim/level-order-cli.ts 2` (all through `pnpm exec tsx --tsconfig tsconfig.app.json`).

Found on the way, not a difficulty fault: `tests/repo/src-idea-paths.test.ts` is red on the merged branches. The area damage commit
`ba881befdb` moved the minion foundation idea to `ideas/done/`, and line 464 of `src/core/version.ts` still names the brainstorm path.
Proposed change, for the owner of that file: point the line at `ideas/done/`.
