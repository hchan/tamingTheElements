---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
parent: ladder-rating-persist-for-titles
---

# Wire recordMatch after Online matches

Step 2 of [ladder-rating-persist-for-titles](../brainstorm/ladder-rating-persist-for-titles.md). `recordMatch` in `src/game/app/rating-elo.ts` is pure and has no caller outside its test and hidden-mmr.ts. After an Online match ends, load the ladder record from the save, call `recordMatch` with the result and opponent rating, and write the record back (async IndexedDB save; wait for navigation to `#main` in specs).

Blocked: needs the ladder record field in the save schema (step 1, owned by the save-schema builder, with its migration test). Do not start before that lands. Test: a unit test over the wiring with a stubbed save, plus a draw and a forfeit case.

## Done

Save schema v2 already had the ladder record. Wired in src/game/app/online-ladder.ts (recorder per screen, once per match id, opponent = RATING_START), called from online-quick.ts onEnd and the forfeit status; tests in online-ladder.test.ts (win, draw, forfeit, failed load).
