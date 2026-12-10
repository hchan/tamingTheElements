---
status: done
added: 2026-12-10
priority: medium
sim: yes
---

# Apocalypse AI use slice (split from [apocalypse-core-sim](../brainstorm/apocalypse-core-sim.md))

Done: scripted AI presses `Cmd.super` in the Apocalypse window when `APOCALYPSE_ENABLED` is on (Hard from the window start, Normal in the last 150 ticks, Easy never), through the optional `ArcadeView.apocalypseLeft`. Flag off: no change, goldens and balance unchanged, no SIM bump. Test: `src/core/agents/scripted-ai/arcade-apocalypse.test.ts`. Remaining stays in the parent idea.
