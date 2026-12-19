---
status: done
priority: low
added: 2026-12-11
---

# Diverted shot lesson bridge

`lessonBridge` (`src/game/fx/sim-event-bridge.ts`) maps `projectileDiverted` (kind 89) to `tte:sim-event` `{kind: 'diverted'}`, so the tutorial and tour can explain air patches like `blocked`. Player 1 filter and dedupe unchanged. The event only exists with `TERRAIN_AIR_DIVERT_ENABLED` (false), so play is unchanged. Parent: [archon-terrain-rules](../in-progress/archon-terrain-rules.md). Test: `sim-event-bridge.test.ts`.
