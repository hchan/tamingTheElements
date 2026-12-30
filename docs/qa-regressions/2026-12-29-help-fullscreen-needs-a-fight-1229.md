---
date: 2026-12-29
report: "Help listed F as Fullscreen, but F does nothing in the menus"
cause: "the F listener is installed with the Phaser game, and the Help row did not say so (idea [help-fullscreen-needs-a-fight-1229](../../ideas/done/help-fullscreen-needs-a-fight-1229.md))"
test: "`src/ui/screens/help-fullscreen-row.test.ts`"
screenshot: "none"
---

Found by probing Help against the input code (not owner-reported).
