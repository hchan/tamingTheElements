---
status: done
added: 2026-11-30
---

# Persist the ladder rating so rank titles can show

Finding from slug titles-on-settings-and-results: src/game/app/rating-elo.ts (LadderRecord, recordMatch, ratingLine) is pure and has no caller outside its own test and hidden-mmr.ts. No save field or UI holds a rating, so a rank title ("titleForRating") has nothing to read on Settings or the results screen. Building the slice needs a save-schema field (ladder record) first, which that WP forbids.

Order: (1) add a ladder record to the save (schema bump + migration test), (2) wire recordMatch after Online matches, (3) add titleForRating in src/ui/screens/titles.ts with thresholds over RATING_START 1500, (4) show on Settings and results via settings-title.ts / results-title.ts. The tour-clear counter is the same schema change; do both in one bump.

Step 3 done: [ladder-rank-title-pure](../done/ladder-rank-title-pure.md) (`titleForRating`, thresholds 1501/1600/1700/1800/1900).

Step 1 done: save schema v2 adds `ladder` (LadderRecordV2, default rating 1500, season "") and `tourClears` (0) with a v1-to-v2 migration (`src/core/save/v2.ts`, `migrations/v1-to-v2.ts`). Still open: step 2 (wire recordMatch after Online matches, bump tourClears on tour clear) and step 4 (UI).

Closed 2026-11-30: recordMatch wired in src/game/app/online-ladder.ts:45, tour clears in src/game/app/tour-clears.ts:19-21, titleForRating in src/ui/screens/titles.ts:45 shown by results-title.ts:16 and settings-title.ts:16 (used in results.ts, settings.ts).
