---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for the Brine Leech, dark slice

Curomo's scripted AI plants the Brine Leech (slot 3) when the foe's centre is within ARCADE_AI_LEECH_ATTACH_PX (152 px Chebyshev: TRAP_PLACE_PX 72 + TRAP_BOX_PX 56 + TRAP_TRIGGER_PX 24), the foe is not guarding, no own Puddle is live (so the foe is not already leeched) and own hp is above ARCADE_AI_LEECH_MIN_HP (2 x LEECH_TITHE_HP = 10); `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_LEECH_ON = false` and `BRINE_LEECH_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `leechPlantWanted` in `src/core/agents/scripted-ai/arcade-leech.ts`, one wired line in `arcade.ts`; tests in `arcade-leech.test.ts`. Range and hp floor are estimates. Parent: [signature-slot3-curomo](../brainstorm/signature-slot3-curomo.md).
