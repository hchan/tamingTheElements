---
status: idea
added: 2026-11-30
priority: low
sim: no
size: S
blocked-by: save-schema ladder record (step 1 of ladder-rating-persist-for-titles)
parent: ladder-rating-persist-for-titles
---

# Wire recordMatch after Online matches

Step 2 of [ladder-rating-persist-for-titles](ladder-rating-persist-for-titles.md). `recordMatch` in `src/game/app/rating-elo.ts` is pure and has no caller outside its test and hidden-mmr.ts. After an Online match ends, load the ladder record from the save, call `recordMatch` with the result and opponent rating, and write the record back (async IndexedDB save; wait for navigation to `#main` in specs).

Blocked: needs the ladder record field in the save schema (step 1, owned by the save-schema builder, with its migration test). Do not start before that lands. Test: a unit test over the wiring with a stubbed save, plus a draw and a forfeit case.
