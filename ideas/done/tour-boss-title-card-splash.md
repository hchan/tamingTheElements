---
status: done
added: 2026-12-10
---

# Tour boss title card on the splash

Status: done (2026-12-10). Slice 2 of [sf-grand-master-bosses](sf-grand-master-bosses.md).

`splashView` (src/game/app/tour-cards.ts) now takes its heading from `tourTitleCard` ("Stage n of 9", "Final stage"), shows the card
subtitle as a `p.vsStageSub` line under `.vsStageName` (styled with the same rule as `vsStageName`), and `tourSplashView`
(src/ui/screens/tour.ts) sets `data-boss="true"` on the last stage. Test: src/game/app/tour-cards.dom.test.ts.

Owed: a real-game screenshot of the boss splash.
