---
status: done
priority: low
added: 2026-12-08
---

# Scripted AI rolls behind the foe, dark (roll-ai-dark)

Done. `src/core/agents/scripted-ai/arcade-roll.ts` sends a dash toward a foe within `ROLL_TRIGGER_PX` at Normal and above, wired into the `ArcadeTactics` step chain next to `superJump`. Dark twice: `ARCADE_AI_ROLL_ON` (arcade-ai-knobs.ts, false) and the sim's `ROLL_ENABLED` (false). Goldens, baselines and SIM_VERSION unchanged. Test: `arcade-roll.test.ts`. Part of [mvc-roll-cross-slice](mvc-roll-cross-slice.md).
