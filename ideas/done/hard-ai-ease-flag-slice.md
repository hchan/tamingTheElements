---
status: done
priority: low
added: 2026-12-08
---

# Hard AI ease flag slice

Added `ARCADE_AI_HARD_EASE_ON = false` (arcade-ai-knobs.ts), an eased Hard row and floor (estimates), `knobsFor`/`fatigueFloor`/`easedFatigueScale` in arcade-ai-ease.ts, wired in arcade.ts. Flag off: no behaviour change. Test: tests/repo/arcade-hard-ease.test.ts. Parent: [hard-ai-spread](../brainstorm/hard-ai-spread.md).
