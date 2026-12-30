---
date: 2026-12-29
report: "Two players with two pads: in the pause menu only Player 1's pad moved, pressed or went back, though the menu offers Player 2 gives up and says a pad's B resumes"
cause: "Menu pad navigation read one pad (idea [two-player-pause-menu-both-pads-1229](../../ideas/done/two-player-pause-menu-both-pads-1229.md))"
test: "`src/game/app/pad-nav-two-player-pause.dom.test.ts`"
screenshot: "none"
---

Found by code reading and a failing test (not owner-reported).
