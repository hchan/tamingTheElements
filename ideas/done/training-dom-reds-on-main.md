---
status: done
added: 2026-11-29
---

# Training dom tests red on main

Commit 27984386c (training-input-toggle) added a fifth panel row, "Input display" (`showInputs`, default On), and did not update three dom specs.
Cause: stale tests, not a code bug. `training-panel-view.dom.test.ts` and `training.dom.test.ts` expected 4 buttons; `training-history.dom.test.ts`
held a button reference across a click, but the panel re-renders (replaces) its buttons on every press, so the old node kept the stale label.
Fix: expect the fifth row and re-query the row after each click. `pnpm exec vitest run --project dom training` is green (14 tests).
