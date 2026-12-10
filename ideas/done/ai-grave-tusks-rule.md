---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for Grave Tusks, dark slice (WP ai-grave-tusks-rule)

Pax's scripted AI plants Grave Tusks (slot 3) when the foe is closing in: its centre is TRAP_PLACE_PX (72) to TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX (152) px away (Chebyshev), the foe is not guarding (the stun is guardable) and no own Spike is live; `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_TUSKS_ON = false` and `GRAVE_TUSKS_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `tusksPlantWanted` in `src/core/agents/scripted-ai/arcade-tusks.ts`, one wired line in `arcade.ts`; tests in `arcade-tusks.test.ts`. Band numbers are estimates. Parent: [signature-slot3-pax](../brainstorm/signature-slot3-pax.md).
