---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
blocked-by: ladder-rating-recordmatch-wiring
parent: ladder-rating-persist-for-titles
---

# Show the rank title on Settings and results

Step 4 of [ladder-rating-persist-for-titles](../brainstorm/ladder-rating-persist-for-titles.md). `titleForRating` exists (see [ladder-rank-title-pure](../done/ladder-rank-title-pure.md)); show it from the saved ladder rating on Settings via `src/ui/screens/settings-title.ts` and on the results screen via `src/ui/screens/results-title.ts`, next to the existing tour title line. Hide the line when no rating is saved. Player-facing words only (no mode words). Tests: extend `settings-title.dom.test.ts` and `results-title.dom.test.ts`. Needs the save field and the recordMatch wiring first ([ladder-rating-recordmatch-wiring](../brainstorm/ladder-rating-recordmatch-wiring.md)).
