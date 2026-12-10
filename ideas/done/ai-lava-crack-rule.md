---
status: done
added: 2026-12-10
priority: low
---

# Lavax Lava Crack AI usage rule (dark)

Twin of [signature-slot3-lavax-dark](signature-slot3-lavax-dark.md) (WP ai-lava-crack-rule). `src/core/agents/scripted-ai/arcade-lava.ts`:
`lavaPlantWanted(selfHero, foeDist, foeGuarding, traps, lavaFlag = LAVA_CRACK_ENABLED, aiFlag = ARCADE_AI_LAVA_ON)`, with
`ARCADE_AI_LAVA_ON = false`. Lavax plants slot 3 when the foe centre is within `ARCADE_AI_LAVA_RANGE_PX` (TRAP_BLAST_PX, 112; estimate),
not guarding, and no own Fire Bomb lives; the caller's `canPlant` still gates cooldown, cap and spot. One import and one call line in `arcade.ts`
next to the Stone Shell line. Flag off: no plant, state hash and goldens unchanged, no SIM bump. Tests: `arcade-lava.test.ts`.
Gaps: no stepped-duel test (flags are consts, ScriptedAI cannot reach them); range is not tuned, no approach/stand check, no balance pass.
Parent: [signature-slot3-lavax](../brainstorm/signature-slot3-lavax.md).
