---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for the Rime Urchin, dark slice (WP ai-rime-urchin-rule)

Morblass's scripted AI plants the Rime Urchin (slot 3) when the foe is closing in: its centre is TRAP_PLACE_PX (72) to TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX (152) px away (Chebyshev), the foe is not guarding (the stun is guardable) and no own Spike is live; `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_URCHIN_ON = false` and `RIME_URCHIN_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `urchinPlantWanted` in `src/core/agents/scripted-ai/arcade-urchin.ts`, one wired line in `arcade.ts`; tests in `arcade-urchin.test.ts`. Band numbers are estimates. Parent: [signature-slot3-morblass](../brainstorm/signature-slot3-morblass.md).
