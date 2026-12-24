---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# tour-real-fights-check-1224

Goal: find out whether World Tour works as real fights from the first stage to the ending. The last check (tour-full-run-check-1224) won and lost fights by setting health to 0, so nobody has measured real ones. Play every stage headlessly with computer players on both sides, report per stage, and fix what is broken in the view or tour model.

## Outcome (2026-12-24)

Real fights work: every Tour fight finished (no stuck fight, no draw, longest about 351 s of the 600 s cap). The climb was
broken: after an Easy stage 1 the beginner and Easy bots won none of 96 fights at Normal stage 2. Fixed in the app layer:
stages 1-3 Easy, stage 4 Normal with the Versus "You up" handicap (the card says "Normal, You up"), stages 5-8 Normal, the
Void Hard. Tests: `src/game/app/tour-model.test.ts`, `src/game/app/tour-match.test.ts`,
`src/game/app/tour-full-run.dom.test.ts` (all three fail on the old curve), `tests/sim/tour-real-fights.test.ts`.

Wins of 96 (24 teams x 4 seeds, every fight independent). Players are bots, not people: `masher` walks at the foe and taps both
attacks; `easy` and `hard` are the scripted AI on the player's side. Command:
`pnpm exec tsx --tsconfig tsconfig.app.json tools/sim/tour-real-fights-cli.ts 4 tour out.json --players=masher,easy,hard`
(before: add `--curve=easy,normal,normal,normal,hard,hard,hard,hard,hard`).

| Stage | Before | masher / easy / hard | After | masher / easy / hard |
|---|---|---|---|---|
| 1 | Easy | 78 / 54 / 96 | Easy | 78 / 54 / 96 |
| 2 | Normal | 0 / 0 / 67 | Easy | 74 / 53 / 96 |
| 3 | Normal | 0 / 0 / 50 | Easy | 85 / 44 / 96 |
| 4 | Normal | 0 / 0 / 52 | Normal, You up | 5 / 0 / 89 |
| 5 | Hard | 0 / 0 / 42 | Normal | 0 / 0 / 51 |
| 6 | Hard | 0 / 0 / 51 | Normal | 0 / 0 / 64 |
| 7 | Hard | 0 / 0 / 41 | Normal | 0 / 0 / 46 |
| 8 | Hard | 0 / 0 / 40 | Normal | 0 / 0 / 46 |
| 9 (Void) | Hard | 0 / 0 / 62 | Hard | 0 / 0 / 62 |

Pass rule (fixed before measuring): masher at least 50 % of stage 2 (77 %, pass) and above 0 % of the first Normal stage
(5 %, pass); hard at least 40 % of stages 2-9 (lowest 48 %, pass); no stage more than 15 points above the one before
(**fails once**: hard at stage 8 to 9, 48 % to 65 %, +17). Nothing measured passes all of it. Keeping stages 6-8 Hard fails
the same step by 23 points; "Foe up" on the Void drops the hard bot to 16 %; "You up" only after a lost fight leaves stage 2
at 0 of 96 on the first try. Still true with bots: a wall remains, now at stage 4, and the masher and Easy bots win nothing from
stage 5 on.

Other findings, not changed:

- Idle player: loses every stage. On stage 1 all 48 rounds run to time because Easy is gentle, not still: it sends commands
  on 98 % of ticks but presses attack about once in 9 s, for 28 % of the team's life per round (24 teams, seed 1).
- Quiet stretch 94 s (idle, stage 8): Pax sends no command from about tick 750 to 4500. Its first ability is `adrenaline`
  (`src/core/data/characters.ts:27`), so `chooseMovement` returns `none` (`src/core/agents/scripted-ai/movement.ts:52`).
  See `ideas/brainstorm/scripted-ai-melee-never-hurts-idle-player.md`.
- Quiet stretch 74 s (masher, old stage 4, team 22 seed 1): two heroes stay at the same spots on the top row while both send
  movement commands, so they look blocked (not traced into the terrain data); the foe presses no attack; time-over ends it.
- Quiet stretch 78 s (masher, stage 9, team 20 seed 2): the masher bot holds up-left against the left side and does not move
  (bot limit); the Void moves but presses attack on 36 of 3907 ticks (`src/core/agents/scripted-ai`).
- Every foe landed attacks in every Tour row with an attacking player; the hazard struck and never decided a fight.
- Bonus stages (from the model numbers, not played): all medals reachable; the Air bonus stage never occurs in a tour
  (wins 3, 6 and 9 give ice, earth, fire).
- Challenges (1 seed, unchanged by this fix): no stuck or drawn fight; Daily won 24/21/24 of 24 (masher/easy/hard); Survival
  median wins 7/1/16; the masher and hard bots clear Ladder rungs 1-6, and the masher is first swept at rung 7.
