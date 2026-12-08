---
status: done
sim: no
size: S
added: 2026-12-08
---

# Tour ending id constants

Export `TOUR_ENDING_ID` and `TOUR_AGAIN_ID` from `src/ui/screens/tour.ts` and use them in the victory view, `src/game/app/tour.ts`,
`src/game/app/tour-cards.ts` and the tour dom tests instead of the `'tourEnding'` / `'tourAgain'` literals. Id strings do not change (e2e selectors and CSS stay valid).
