---
status: done
added: 2026-12-15
priority: medium
---

# Unit test for arcade-survival helpers

`src/game/app/arcade-survival.ts` (survivalBestCaption, beginSurvival, survivalPick, survivalStep) had no test.
`src/game/app/arcade-survival.dom.test.ts` now pins them with an in-memory best-streak store.
