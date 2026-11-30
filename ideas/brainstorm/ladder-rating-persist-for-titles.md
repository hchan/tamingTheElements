---
status: idea
added: 2026-11-30
---

# Persist the ladder rating so rank titles can show

Finding from slug titles-on-settings-and-results: src/game/app/rating-elo.ts (LadderRecord, recordMatch, ratingLine) is pure and has no caller outside its own test and hidden-mmr.ts. No save field or UI holds a rating, so a rank title ("titleForRating") has nothing to read on Settings or the results screen. Building the slice needs a save-schema field (ladder record) first, which that WP forbids.

Order: (1) add a ladder record to the save (schema bump + migration test), (2) wire recordMatch after Online matches, (3) add titleForRating in src/ui/screens/titles.ts with thresholds over RATING_START 1500, (4) show on Settings and results via settings-title.ts / results-title.ts. The tour-clear counter is the same schema change; do both in one bump.

Step 3 done: [ladder-rank-title-pure](../done/ladder-rank-title-pure.md) (`titleForRating`, thresholds 1501/1600/1700/1800/1900).
