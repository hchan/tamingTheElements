---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for the Ashen Maw, dark slice

Sindarosa's scripted AI plants the Ash Maw (slot 3) when the foe is in the step-in band: its centre is TRAP_PLACE_PX (72) to TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX (152) px away (Chebyshev), or rooted (any distance up to 152), the foe is not guarding and no own Spike is live; `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_MAW_ON = false` and `ASH_MAW_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `mawPlantWanted` in `src/core/agents/scripted-ai/arcade-maw.ts`, one wired line in `arcade.ts`; tests in `arcade-maw.test.ts`. Band numbers are estimates. Parent: [signature-slot3-sindarosa](../brainstorm/signature-slot3-sindarosa.md).
