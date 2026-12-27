---
status: done
added: 2026-12-27
priority: medium
sim: no
size: S
---
# World Tour and Survival are still fairly hard after the fight rules that went live since 2026-12-24

## Problem

Orbs, the guard feint and cast abort, the partner assist and computer opponent changes went live after the World Tour difficulty
curve was last measured (ideas/done/tour-real-fights-check-1224.md). Nobody has re-measured Tour or Survival since.

## Files

- tools/sim/tour-real-fights.ts, tools/sim/tour-real-fights-cli.ts (read-only runner)
- src/game/app/tour-model.ts, src/game/app/survival-run.ts (only if a fight became a wall, trivial or endless)

## Test

A failing test for any fix in Tour or Survival data outside src/core; none when the measurement is fine.

## Acceptance

Same seeds, teams and player bots as the earlier check; a before and after table with sample sizes; every broken fight either fixed in
the app layer with a test, or written down here with a proposed fix.

## Outcome (2026-12-27)

World Tour and Survival are about as hard as on 2026-12-24. No fight became a wall, trivial or endless, so no game code or data changed.

Method: the same fights (teams, leads, seeds, player bots) on `8250be0a81` (the earlier check, "before") and on `565c8f97f2` (SIM_VERSION
183, "after"). The before run gives the recorded strong-bot Tour wins exactly. All numbers are measured. Players are bots, not people, and
stand in for them only roughly: `masher` walks at the foe and taps both attacks, `easy` and `hard` are the scripted AI on the player's
side. `masher` and `easy` never use the partner assist or an orb ability, so they say nothing about a player who uses the new moves.
Counter-swap is in the code but still switched off (`COUNTER_SWAP_ENABLED` false).

World Tour, fights won of 96 per stage and bot (24 teams x 4 seeds), before -> after:

| Stage | Level | masher | easy | hard |
|---|---|---|---|---|
| 1 | Easy | 78 -> 78 | 54 -> 55 | 96 -> 96 |
| 2 | Easy | 74 -> 77 | 53 -> 52 | 96 -> 96 |
| 3 | Easy | 85 -> 86 | 44 -> 45 | 96 -> 96 |
| 4 | Normal, You up | 5 -> 5 | 0 -> 0 | 89 -> 93 |
| 5 | Normal | 0 -> 0 | 0 -> 0 | 51 -> 61 |
| 6 | Normal | 0 -> 0 | 0 -> 0 | 64 -> 56 |
| 7 | Normal | 0 -> 0 | 0 -> 0 | 46 -> 46 |
| 8 | Normal | 0 -> 0 | 0 -> 0 | 46 -> 48 |
| 9 (Void) | Hard | 0 -> 0 | 0 -> 0 | 62 -> 61 |
| all (of 864) | | 242 -> 246 | 151 -> 152 | 646 -> 653 |

- The largest moves are the strong bot at stage 5 (+10 fights, 95 % range 0 to +20 points) and stage 6 (-8, -17 to 0), resampled by team.
  Both touch zero and there are 27 such rows, so they are not treated as real.
- The difficulty still rises to stages 7 and 8 and eases at the Void for the strong bot (48 to 61 of 96, before 46 to 62), as before.
- Length: median fight 67-213 s after against 67-236 s before; per row the median moved by 24 s at most. Longest 357 s (before 344) of
  the 600 s cap. No draw and no stuck fight in either.
- Time-outs: rounds ending on time are the same or slightly fewer in most rows.
- Quiet stretches of a minute or more (no attack landing): 11 of 2592 fights on both sides, and all those fights ended. The new ones
  were not traced.
- Where the weak bots win nothing (stages 4-9) a win rate cannot show a change. Their damage moved little: damage dealt to the foe, as a share of one full team's life,
  is within 6 points of before (`easy` slightly lower in most of those stages; not tested for significance).
- Idle player: still loses every stage (24 of 24 each). Not re-run on the old commit.

Survival (the Challenges one), 96 runs per bot (24 leads x 4 seeds), wins per run:

| Bot | Mean before -> after | Median | Best | 95 % range of the mean change |
|---|---|---|---|---|
| masher | 8.2 -> 8.4 | 7 -> 8 | 16 -> 16 | -0.3 to +0.8 |
| easy | 1.3 -> 1.4 | 0 -> 0 | 15 -> 15 | -0.1 to +0.5 |
| hard | 14.5 -> 14.3 | 15 -> 15 | 20 -> 23 | -0.8 to +0.6 |

No run reaches the 40-round stop, and there is no draw or stuck fight.

Unchanged from before, and not caused by the new rules: the weak bots hit a wall where Normal begins (World Tour stage 4; Survival round
16, where `masher` won 2 of 36 rounds in rounds 16-20 before and 3 of 39 after). The `easy` bot wins under half its first Survival rounds
and half its runs end with no win. Whether a person meets the same wall is not known.

Not checked: Versus Survival with its stage choice, the Daily Challenge, the Ladder, the bonus stages, and anything in a browser.

Commands: `pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-real-fights-cli.ts 4 tour out.json --players=masher,easy,hard`
(Survival: `4 survival`; idle: `1 tour ... --players=idle`), then `pnpm exec tsx tools/sim/tour-real-fights-compare.ts before.json after.json`.
