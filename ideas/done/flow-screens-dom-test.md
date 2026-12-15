---
status: done
added: 2026-12-15
priority: medium
---

# dom test for flow-screens

Finding: no new test needed. `src/game/app/flow-screens.dom.test.ts` (13 tests), `flow-results.dom.test.ts` (11) and
`flow-screen-table.dom.test.ts` already exist and exercise `flowScreens`, `newGameScreen`, `battleScreen` and `resultsScreen`
through `AppFlow` (flow.ts imports flow-screens.ts). The scout's "no test imports them directly" is true but they are covered
through flow.ts, the style the sibling tests use. No code change.
