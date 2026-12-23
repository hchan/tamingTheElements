---
status: done
added: 2026-12-23
sim: yes (agents view; no flag flip)
size: S
priority: low
---

# AI assist call deadlocks after a refused press

Found by [assist-call-ai-match-test-1223](../done/assist-call-ai-match-test-1223.md). Stepped 2v2 Arcade, yAssist on, Normal AI with assistCallOn, 3000 ticks, seed 1 (all three styles) and Hard seeds 1-5: the AI presses Assist exactly once (tick 38 on seed 11) and never again, with 0 assistCalled. The sim refused that press (the active hero was not `isFree`: dash, charge, block or support-cast window that the AI's gate does not check), and the press stays stored in `AssistT.pressTick`. `AssistTeamView.pressPending` (view-assist.ts) is `pressTick !== 0` with no age rule, while the sim's own `assistPending` ages a press out after BUFFER_TICKS, so `assistCall` (`own.pressPending`) is blocked for the rest of the match. Cause unverified beyond the probe: fix idea is an age rule in the view (or clearing a stale press in assistStep). Measurements: Normal over seeds 2-6 gives 4-5 calls per 3000 ticks; Hard seeds 1-5 mostly 0.

## Outcome

Fixed in the AI view: `assistView` pressPending now ages out with the sim BUFFER_TICKS (src/core/sim/view-assist.ts). Tests: src/core/sim/view-assist-more.test.ts (stale press not pending) and src/core/agents/scripted-ai/arcade-assist-call-match.test.ts (seed 11 now calls at least once; seed 2 pin unchanged at 5). Knob stays off by default (ARCADE_AI_ASSIST_ON = false); no sim change.
