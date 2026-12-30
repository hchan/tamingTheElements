---
date: 2026-12-29
report: "With two players, the screen reader repeated \"Player 1 healed.\" every few seconds during one steady heal"
cause: "The quiet window remembered one heal time for both players' lines (idea [two-player-heal-line-repeats](../../ideas/done/two-player-heal-line-repeats.md))"
test: "`src/game/fx/local-two-heal-line.test.ts`"
screenshot: "none"
---

Found by an accessibility hunt (not owner-reported).
