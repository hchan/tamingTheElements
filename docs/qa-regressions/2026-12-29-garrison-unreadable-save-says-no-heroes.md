---
date: 2026-12-29
report: "In the game, a save that could not be read made the Garrison say \"No heroes yet.\" and hero details say \"Unknown character\", with no Retry"
cause: "The app's loaders turned a failed read into \"no save\", so the screens' load-error state was never reached (idea [garrison-load-failure-in-app-1229](../../ideas/done/garrison-load-failure-in-app-1229.md))"
test: "`src/game/app/flow-screens.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported).
