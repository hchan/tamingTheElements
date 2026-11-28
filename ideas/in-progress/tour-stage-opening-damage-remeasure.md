---
status: in-progress
added: 2026-11-27
---

# Re-measure Tour stage 1 opening damage

From QA r110 #12 (see [qa-r110-findings](../done/qa-r110-findings.md)). The finding was 53 damage to the player in the first 6 s of a Tour stage on Easy.

Shipped since: the Easy opening grace, `ARCADE_AI_EASY_OPENING_TICKS` 175 (3.5 s, SIM_VERSION 97), and the Tour `openingRush` in `src/game/app/tour-match.ts`.

Still open: nobody has re-measured the first 6 s with both in place. Measure the damage taken by the player in the first 6 s of Tour stage 1 across several seeds (headless, no browser). If it is still high, the `openingRush` dash may be the cause; then plan the fix with an Opus planner. Report numbers as measurement.

## Findings (2026-11-28, measurement)

Tool: `tools/sim/tour-opening-damage.ts` and `-cli.ts` (`pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-opening-damage-cli.ts 16 6`), test `src/game/app/tour-opening-damage.test.ts`. Headless sim, SIM_VERSION 97, hero fiara/rokcore/curomo, run seeds 1..16, stage 1 Easy, HP the player team lost in the 6 s after the round intro (measurement):

| player | foe | min | mean | max |
|---|---|---|---|---|
| idle | plain Easy AI | 0 | 19.0 | 64.0 |
| idle | with openingRush | 0 | 24.0 | 64.0 |
| Easy bot | plain | 0 | 11.7 | 52.2 |
| Easy bot | with openingRush | 0 | 8.4 | 52.2 |
| Normal bot | plain | 0 | 21.7 | 104.3 |
| Normal bot | with openingRush | 0 | 26.4 | 128.0 |

- Most seeds are 0 to 30; the tail is a few seeds (seed 5 on every row: 52 to 128) where the foe hits early whatever the player does. The old QA figure (53) matches the Easy-bot tail (52.2), so a heavy tail remains.
- The rush adds about 5 mean damage against an idle or Normal-level player and lowers it for the Easy bot; it is not the cause of the tail (seed 5 is identical with and without it for idle and Easy bot).
- Not attributed per source; damage can include stage hazards.

Status: mean is moderate, tail still high (64 idle vs 53 reported). No src/core change made.

Follow-ups for an Opus planner (not built): 1. Attribute seed 5's opening damage by source (foe ability, hazard, tag) and decide whether the Easy grace should cover it. 2. Set a target band for the stage 1 opening (now about 24 idle / 8 Easy-bot mean) and tune toward it.
