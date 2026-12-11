---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for the Dust Devil, dark slice (WP ai-dust-devil-rule)

Cyclonius's scripted AI plants the Dust Devil (slot 3, TrapKind.gust variant) on a foe at mid range: its centre is ARCADE_AI_DEVIL_MIN_PX (72 + 8 = 80, so not adjacent in melee range, since melee hurts the devil) to ARCADE_AI_DEVIL_MAX_PX (72 + 56 + 24 + 90 drift = 242) px away (Chebyshev), the foe is not guarding (the shove skips a guarding foe) and no own Gust is live; `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_DEVIL_ON = false` and `DUST_DEVIL_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `devilPlantWanted` in `src/core/agents/scripted-ai/arcade-devil.ts`, one wired line in `arcade.ts`; tests in `arcade-devil.test.ts`. Band numbers are estimates. Parent: [signature-slot3-cyclonius](../brainstorm/signature-slot3-cyclonius.md).
