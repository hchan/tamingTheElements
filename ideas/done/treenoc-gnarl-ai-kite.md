---
status: done
added: 2026-12-10
priority: low
---

# Treenoc Gnarlroot AI kite (dark)

Slice of [signature-slot3-treenoc](../brainstorm/signature-slot3-treenoc.md) (AI usage rule). `src/core/agents/scripted-ai/arcade-gnarl.ts`
holds `ARCADE_AI_GNARL_ON = false` and `gnarlKiteDir`; `arcade.ts` replaces Treenoc's move bits with a step back toward its own live, armed
sapling when it stands more than `GNARL_REACH_PX / 2` (70 px; estimate) from it and the foe is outside the sapling's reach, drawing the foe into the whip square.
Needs both `GNARLROOT_ENABLED` and the AI flag. Flags off: no behaviour change, no SIM_VERSION bump. Gap: no match-level flag-on test.
