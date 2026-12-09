---
status: done
sim: no
size: S
added: 2026-12-08
---

# Results title row id consts

Export `RESULTS_PLAYER_TITLE_ID` and `RESULTS_RANK_TITLE_ID` from `src/ui/screens/results-title.ts` and use them in its dom test and `src/game/app/online-ladder.ts`. Id values unchanged.

Follow-up: `src/game/app/online-ladder-rank.dom.test.ts` still uses the `#resultsRankTitle` literal.
