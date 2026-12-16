---
status: done
added: 2026-11-29
---

# Titles on Settings and World Tour results

Show the earned title (src/ui/screens/titles.ts) on the Settings screen and the World Tour results screen, and award titles for ladder rank and tour clears. Tour clears need a new stat (persisted counter), so check the save schema before building. UI only apart from the stat; no src/core change.

## Progress (2026-11-29)

Done: Settings shows `Title: <name>` from `titleForChapter(save.chapter)` (`src/ui/screens/settings-title.ts`, hooked in `settings.ts`; dom test `settings-title.dom.test.ts`). No save-schema change.

Remaining: World Tour results screen title, ladder-rank titles, and the tour-clear persisted counter (needs a save-schema check).

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice (settled by the 2026-12-01 progress below): World Tour results screen title, ladder-rank titles, tour-clear persisted counter.

## Progress (2026-12-01, ideas-done-sweep-1201)

All slices verified shipped on main c1a1dbbbb: results title row `resultsTitleRow` and rank row `resultsRankRow` (`src/ui/screens/results-title.ts`, wired in `results.ts` line 91 and `src/game/app/online-ladder.ts`), `titleForTourClears` (`src/ui/screens/titles.ts`), persisted counter `recordTourClear` and `appendTourClearTitle` (`src/game/app/tour-clears.ts`, wired in `src/game/app/tour.ts`; dom test `tour-clears.dom.test.ts`). Moved to done.
