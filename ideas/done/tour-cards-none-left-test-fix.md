---
status: done
priority: high
added: 2026-12-08
---

# tour-cards dom test expects the old defeat wording

`tour-lost-card-no-continues-text` changed the no-continues defeat text to "No continues left: the tour is over." but `src/game/app/tour-cards.dom.test.ts` still expected "None left: ...". The builder did not run the dom project. The test now expects the new wording.
