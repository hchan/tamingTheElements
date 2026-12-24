---
status: idea
added: 2026-12-23
priority: low
---

# Scripted AI as Pax (melee) never damages an idle player in 3000 ticks

Found while moving the tester-mode "God mode off, idle player gets hurt" e2e assertion to a unit test
(src/core/agents/scripted-ai/idle-player-hurt.test.ts). Measured: ScriptedAI profiled pax vs idle fiara and pax vs idle pax,
seeds 1-4, level 1, xp 1: the player's hp stays at its start for the whole 3000 ticks. Sindarosa and Curomo do hurt it.

## Proposed fix

Check whether the melee profile approaches and strikes at level 1 (or whether the strike never lands); if it is a real AI gap,
fix it in a sim-free agent change and add `pax` to the pair list of the test above.

## Test

Add `['fiara', 'pax']` to the table in idle-player-hurt.test.ts; it must pass.
