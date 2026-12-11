---
status: done
added: 2026-12-10
priority: low
---

# Ishimi Bloat Slime AI usage rule (dark)

Twin of [signature-slot3-ishimi](../brainstorm/signature-slot3-ishimi.md) (WP ai-bloat-slime-rule). `src/core/agents/scripted-ai/arcade-slime.ts`:
`slimePlantWanted(selfHero, foeDist, foeGuarding, traps, slimeFlag = BLOAT_SLIME_ENABLED, aiFlag = ARCADE_AI_SLIME_ON)`, with
`ARCADE_AI_SLIME_ON = false`. Ishimi plants slot 3 when the foe centre is within `ARCADE_AI_SLIME_RANGE_PX` (SLIME_SPLASH_PX, 112; estimate),
not guarding, and no own Puddle lives; the caller's `canPlant` still gates cooldown, cap and spot. One import and one call line in `arcade.ts`
after the Ashen Maw line. Flag off: no plant, state hash and goldens unchanged, no SIM bump. Tests: `arcade-slime.test.ts`.
Gaps: no stepped-duel test (flags are consts, ScriptedAI cannot reach them); range is not tuned, no approach/stand check, no balance pass.
Parent: [signature-slot3-ishimi](../brainstorm/signature-slot3-ishimi.md).
