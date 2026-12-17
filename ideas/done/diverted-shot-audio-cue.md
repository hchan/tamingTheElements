---
status: done
priority: low
added: 2026-12-10
---

# Diverted shot audio cue

`pickCues` (`src/game/audio/arcade-cues.ts`) plays the dash whoosh at `DIVERT_PITCH` (1.3) and `DIVERT_GAIN` (0.5) for `projectileDiverted` (kind 89); it left the `SILENT` table. The event only exists with `TERRAIN_AIR_DIVERT_ENABLED` (false), so play is unchanged. No new sample. Parent: [archon-terrain-rules](../in-progress/archon-terrain-rules.md). Test: `arcade-cues.test.ts`.
