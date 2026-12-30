---
date: 2026-12-29
report: "Restart from the pause menu of a full screen fight dropped out of full screen"
cause: "The old game is destroyed a frame after the new one is created, and its teardown left full screen (idea [restart-keeps-fullscreen-1229](../../ideas/done/restart-keeps-fullscreen-1229.md))"
test: "`src/game/boot/presentation.dom.test.ts`"
screenshot: "none"
---

Found while checking window changes during fights.
