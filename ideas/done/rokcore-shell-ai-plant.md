---
status: done
added: 2026-12-10
priority: low
---

# Rokcore Stone Shell AI plant (dark)

Slice of [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md) (AI usage rule). `src/core/agents/scripted-ai/arcade-shell.ts`
holds `ARCADE_AI_SHELL_ON = false` and `shellPlantWanted`; `arcade.ts` plants slot 3 when Rokcore sees a foe shot land within
`ARCADE_AI_SHELL_WITHIN` (= `ARCADE_AI_GUARD_AT`, 20 ticks; estimate) and has no own shell live. Needs both `STONE_SHELL_ENABLED` and the AI flag.
Flags off: no behaviour change, no SIM_VERSION bump.
