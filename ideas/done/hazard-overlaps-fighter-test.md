---
status: done
added: 2026-11-30
---
# Test overlapsFighter

`overlapsFighter` in `src/game/fx/hazard-foe-overlap.ts` has no test. Add cases to `src/game/fx/hazard-foe-overlap.test.ts`: hit on a live overlapping box, false when `live()` rejects the flags (benched or dead), false with no overlap, and every fighter is visited.
