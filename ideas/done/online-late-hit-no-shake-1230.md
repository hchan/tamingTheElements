---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# Online, a corrected hit sometimes had no screen shake or victim jitter

A 40-match fake-link sweep showed 68 of 5130 hit stops never shown. The stop reached `EventFx` before its hit (a predicted
guarded hit that turned out clean keeps the same stop, which is not sent again), or the moved hit's own stop was taken for
that earlier one. The hit's flash, number and sparks showed; only the shake and jitter were missing, the hit arriving 1 to 6
ticks late.

## Outcome

`EventFx` keeps an unpaired hit stop per source and plays it with a hit of that source within the rollback window. Same
sweep after: 2 of 5130 (one is a spin ability shown as a later pulse). View only. Test: `src/game/fx/late-events.test.ts`
(two cases failed before the fix).
