---
date: 2026-12-29
report: "Two players on the hero picker: after Player 2 moved, Player 1's Enter picked the hero under Player 2's cursor"
cause: "Every cursor move focused the tile, whichever player's it was (idea [two-player-cursor-steals-focus-1229](../../ideas/done/two-player-cursor-steals-focus-1229.md))"
test: "`src/ui/screens/roster-view-two-player-focus.dom.test.ts`"
screenshot: "none"
---

Found by probing two-player play (not owner-reported).
