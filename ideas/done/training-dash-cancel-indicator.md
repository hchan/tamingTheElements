---
status: done
added: 2026-12-12
priority: low
---

# Training panel: dash-cancel window indicator

Slice 1 of [sf-combo-links-cancels](../done/sf-combo-links-cancels.md): draw the cancel-window indicator in the Training panel (no core). `src/game/hud/cancel-window.ts` has no production importer.

- **Files:** src/game/app/training.ts, src/game/app/training-panel-view.ts, src/game/app/training-panel-view.dom.test.ts
- **Goal:** feed a `CancelWindowTracker` with `view.arcade().gameTick` and `comboHits[0]` in the Training `onUpdate`; add `panel.setCancel(text)` with a `data-row=cancel` line showing `cancelWindowText` ("Cancel 7" while open, empty when closed). Re-render only when the text changes.
- **Test:** DOM test for `setCancel('Cancel 7')` and `setCancel('')`; tracker-fed case: text appears on the tick the combo count rises and clears after LINK_WINDOW_TICKS (10).
- **Acceptance:** cancel-window.ts has a production importer; no src/core change; gate:fast green.
