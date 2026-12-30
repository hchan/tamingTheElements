---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# Online, a taken-back hazard hit showed a heal and said Healed

The heal watcher forgot its baseline only for `damage` and `hitConfirmed`, not `hazardHit`, so a rollback that took back a
lava or rockfall hit read the returned health as a heal.

## Outcome

The heal watcher also forgets its baseline for the fighter a taken-back `hazardHit` names. View only, `src/core`
untouched. Test: `src/game/fx/heal-hazard-rollback.test.ts` (failed before the fix).
