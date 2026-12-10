---
status: done
priority: low
added: 2026-12-10
---

# Echo chime: AI steps out of ring 2

Behind `ARCADE_AI_CHIME_ESCAPE_ON = false` (src/core/agents/scripted-ai/arcade-chime.ts), wired in `avoidTraps` (arcade-movement.ts). `TrapView.ringIn` (src/core/agents/observation.ts) is set only for an Echo-owned Gust with `armAt < 0` (a Dust Devil is Cyclonius-owned, so it never sets it). Flag on: Normal and Hard step out of the `CHIME_RING2_PM` square when the exit fits in the ticks left at 3 px per tick (estimate), else guard. No sim state change, no SIM_VERSION bump. Tests: arcade-chime.test.ts. Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md).
