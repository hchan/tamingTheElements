---
status: done
priority: low
added: 2026-12-08
---

# MvC super jump AI slice (dark)

Goal: the scripted AI uses the super jump (dash with up and down held) when the foe is beyond a plain dash's reach but within 1.8x of it and no shot is incoming. Behind `ARCADE_AI_SUPER_JUMP_ON` (default false, arcade-ai-knobs.ts) and only when `SUPER_JUMP_ENABLED` is true. Integer maths, no RNG, no SIM bump while dark. Tests: src/core/agents/scripted-ai/arcade-super-jump-ai.test.ts. Parent idea: ideas/brainstorm/mvc-dash-roll-cancel.md (remaining: cue, training frame data, go-live).
