---
status: done
priority: medium
added: 2026-12-10
---

# Counter-swap AI (dark)

Goal: slice of ideas/brainstorm/mvc-variable-counter.md. Normal and Hard scripted AI tag out of block-stun when counterSwapAllowed passes, behind ARCADE_AI_COUNTER_SWAP_ON (false) and COUNTER_SWAP_ENABLED (false).

Progress: done 2026-12-10. src/core/agents/scripted-ai/arcade-counter-swap.ts (flags are optional trailing args defaulting to the constants), chained in arcade.ts beside roll and superJump; ArcadeView gains optional selfBlockStun (observation.ts). Easy never. No SIM_VERSION bump, goldens unchanged. Test: src/core/agents/scripted-ai/arcade-counter-swap.test.ts.
