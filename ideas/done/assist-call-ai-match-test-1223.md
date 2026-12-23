---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Stepped 2v2 match test for AI assist calls

Parent: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md).

Add src/core/agents/scripted-ai/arcade-assist-call-match.test.ts: a stepped 2v2 Arcade match with `yAssist` on and `ArcadeTactics` built with `assistCallOn: true`. Assert the AI emits `assistCalled` at least once over a bounded number of ticks, and never with the knob off. Modelled on arcade-chime-match.test.ts. Test only: no src/core source, golden, baseline or SIM_VERSION change.

## Outcome

src/core/agents/scripted-ai/arcade-assist-call-match.test.ts: stepped 2v2, seed 2, 3000 ticks, assistCalled on=5, off=0. Seed 1 never calls (stale pressPending, see assist-ai-stale-press-pending-1223).
