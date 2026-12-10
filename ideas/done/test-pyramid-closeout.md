---
status: done
added: 2026-12-10
priority: high
---

# Test pyramid closeout

Closed `ideas/done/test-pyramid-shift-e2e-down.md`: every M move on its last "still open" list is done (callout-pop-lanes, combo-anchor, sprite-sheets, tester-mode, plus the responsive help routes and fullscreen moved to dom tests). The three tests left in `tests/e2e/responsive.spec.ts` (canvas fit and sim hash cited by PARITY U05, menu/help/garrison/battle viewport fit, resize mid-battle with no leaked listeners) were re-read and each needs real layout, the Phaser scale manager or the real game, so they stay in e2e. A `## Closeout` section on the idea names them and says why; no specs or tools/ci were touched.
