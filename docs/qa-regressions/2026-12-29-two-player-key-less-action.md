---
date: 2026-12-29
report: "Two players on one keyboard: after rebinding, a Player 1 action (for example Dash) could have no key at all"
cause: "The action's keys were Player 2's and other actions held all its default keys, so the fallback found nothing (idea [two-player-unbound-key-1229](../../ideas/done/two-player-unbound-key-1229.md))"
test: "`src/game/input/local-two-unbound.test.ts`"
screenshot: "none"
---

Found by testing a suspected fault; the table in docs/QA-REGRESSIONS.md is generated from these files.
