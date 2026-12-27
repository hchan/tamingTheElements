---
status: done
added: 2026-12-27
priority: high
class: bug
---
# In team fights the computer opponent no longer walks into a rock

In 2v2 and 3v3 on the earth stage, a computer hero with nothing to do is told to step onto the opponent's row. That step ignores rocks, so the hero can
press into one for over a minute (Morblass held "down" for 3510 ticks; ideas/done/computer-opponent-stuck-check-1227.md, case 1).

- Where: `teamAgent` in `src/game/app/arcade-setup.ts`, and its twin `makeTeamAgent` in `tools/sim/run-match-agents.ts`, which must keep the same rule.
- Goal: the step never presses into a rock; the hero goes round it or waits for its own agent. One shared rule for both copies.
- Test: the measured case (Morblass with Curomo, Easy, seed 1), failing on the old code.

## Outcome

Done. Both team bots now call one rule, `rowStep` (`src/core/agents/row-step.ts`): the row step is unchanged unless it would enter a rock; then the hero
walks sideways to the nearer column where the step is free, and sends nothing when neither side is reachable. 1v1, SIM_VERSION, goldens and baselines are
untouched. Test: `src/game/app/arcade-setup-rock.test.ts` (the measured case: 3510 presses in place before, under 150 now), with the tools bot in
`tests/repo/team-bot-row-step.test.ts` and the rule's cases in `src/core/agents/row-step.test.ts`.

In the measured fight Morblass now gets round the rock and then mostly stands level with the foe, because its own agent sends nothing there
(`computer-opponent-stands-still-1227`).
