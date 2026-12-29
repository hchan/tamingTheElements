---
date: 2026-12-29
report: "With JavaScript off, or in a browser too old for the game, the first page stayed on Loading... with no explanation"
cause: "index.html had no noscript or nomodule text, and its error handler used replaceChildren, which some of the old browsers that fail on the game lack (idea [first-load-failure-1229](../../ideas/done/first-load-failure-1229.md))"
test: "`src/game/boot/entry-failure.dom.test.ts`"
screenshot: "none"
---

Found by reading the code, not reported by a player.
