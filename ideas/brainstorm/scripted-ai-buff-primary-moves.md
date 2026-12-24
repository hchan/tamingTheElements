---
status: idea
added: 2026-12-23
priority: low
sim: yes
---

# Scripted AI with a buff primary (Pax) should walk towards the player

Legacy doMovement ignores buff primaries, so Pax's AI never moves (KNOWN-BUGS row `ai-buff-primary-immobile`, cause
`src/core/agents/scripted-ai/movement.ts:52`, `chooseMovement` returns `'none'` for the `other` primary type).

## Proposed fix

`if (c.selfMelee) return 'towards';` before the final `return 'none'`. Measured: it makes Pax hurt an idle player, but moves the pinned
agent digests (agent-snapshot.test.ts two tests, arcade-moth.test.ts:110) and any golden or balance baseline with a ScriptedAI Pax.

## Test

Turn the `it.fails` in `src/core/agents/scripted-ai/idle-player-hurt.test.ts` into a plain `it`; re-pin the digests and re-record baselines with a stated reason.
