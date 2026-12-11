---
status: done
priority: low
added: 2026-12-08
---

# Hard AI no-sidestep dark flag

Added `ARCADE_AI_HARD_NO_SIDESTEP_ON = false` (arcade-ai-knobs.ts) and an optional `noSidestep` constructor arg on `ArcadeTactics` (default the constant). On: the Hard dodge dashes toward the foe instead of the sidestep. Test: src/core/agents/scripted-ai/arcade-hard-sidestep.test.ts. Measured NO-GO (sd 24.39 off vs 24.64 on), see [hard-ai-spread](../brainstorm/hard-ai-spread.md).
