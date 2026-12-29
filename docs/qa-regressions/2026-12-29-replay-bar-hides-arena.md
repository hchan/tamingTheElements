---
date: 2026-12-29
report: "In the Replay Viewer the control bar lay over the bottom of the fight (149 px at 1280x720), hiding the arena floor and any fighter standing there; the input lists covered the bottom corners too"
cause: "The arena stayed as tall as the window under a fixed bar (idea [replay-bar-hides-arena-1229](../../ideas/done/replay-bar-hides-arena-1229.md)). It now ends at the bar's measured height, with a band at each side for the input lists, and Phaser is refitted as soon as that box changes (its own re-read runs before the bar has been measured)"
test: "`src/game/app/replay-viewer-fit.dom.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
