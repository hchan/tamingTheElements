---
status: done
added: 2026-12-10
---

# Board line for power-point perks

Slice of [archon-power-points](../brainstorm/archon-power-points.md): `boardLine` in `src/game/app/board-lines.ts` gets a `power-point` event `{element, hero}`. Fire and air read "<Hero> holds a <element> power point, plus 1 reach."; water and earth read "<Hero> holds a <element> power point and heals." Tests in `board-lines.test.ts`. UI wiring of the event stays open.
