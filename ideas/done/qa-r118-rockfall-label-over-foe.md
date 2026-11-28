---
status: done
added: 2026-11-27
---

# QA r118 N2: hazard label painted over the far foe (Earth arena)

From qa-r118-findings (low). In the Earth arena the far foe is drawn half cut by the right edge and the "ROCKFALL 2s" warning label sits over its body (`earthPax-t500.png`). The label should anchor beside the hazard, not over a hero.

Code: `src/game/fx/hazard-view.ts` (`hazardLabel`, chip placement around line 305). Add a placement test in `hazard-view.test.ts` that the chip box does not overlap a fighter's rect.

Shipped: the hazard chip now slides sideways off any live fighter box (`chipClearX` in hazard-view.ts, tested in hazard-view.test.ts).
