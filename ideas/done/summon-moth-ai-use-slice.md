---
status: done
priority: low
added: 2026-12-08
---

# Summon moth: AI use slice

Goal: scripted AI with withSummons on plants the Ember Moth like a trap and never a second while its own one lives (dark, no SIM bump).

Done: the existing trap reasons already press Cmd.trap (trapKindOf plants the moth for a fire hero); canPlant in src/core/agents/scripted-ai/arcade.ts now refuses while an own moth is live. Flag off the command stream is byte-identical (digest pinned in arcade-moth.test.ts, taken before the change).

Remaining: task 4 (counterplay) and 5 (go-live balance run and SIM_VERSION bump).
