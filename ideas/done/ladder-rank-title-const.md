---
status: done
sim: no
size: S
added: 2026-12-08
---

# Ladder rank title const

`src/game/app/online-ladder-rank.dom.test.ts` used the `'#resultsRankTitle'` literal twice; it now uses the exported
`RESULTS_RANK_TITLE_ID` from `@ui/screens/results-title`. Test-only, id unchanged.
