---
status: done
added: 2026-11-15
sim: yes (scripted AI step-apart) | size: small | blocked-by: none
priority: medium
---

# AI leaves a stunned foe overlapped in open field

Hard AI no longer leaves a stunned foe alone at the wall (WALL-3b), but in the open field it still stands inside a stunned foe. Decide whether step-apart should apply there too.

## Triage 2026-11-27 (sim-blocked)

The fix lives in `src/core/agents/scripted-ai/arcade-ai-wall.ts` (`wallHold`, which gates `stepApart` on a near-wall foe) and `arcade.ts`. Both are under `src/core`, so a builder outside the sim cannot touch them, and it changes AI output, hence goldens and balance baselines.

Failing reproduction to add as a test next to `step-apart.test.ts` (use `it.fails` until fixed): Hard AI, foe stunned, boxes overlapped at mid-field (e.g. self `{x:400,y:100}`, foe `{x:390,y:100}`, platform 800x400, foe not within a wall band). Expected: the command contains a move away from the foe (`stepApart` result, `Cmd.right` here). Actual: `wallHold` returns the command unchanged, so the AI keeps attacking from inside the foe.

## Done 2026-12-09 (SIM_VERSION 130)

`wallHold` now steps apart from an overlapped foe in the open field too. Test in `src/core/agents/scripted-ai/step-apart.test.ts`; balance:compare Arcade +0.0pp for all 24 races.
