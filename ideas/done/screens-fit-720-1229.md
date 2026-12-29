---
status: done
added: 2026-12-29
priority: high
size: S
sim: no
class: visual
---

# screens-fit-720-1229

Goal: the Replay Viewer did not fit a 1280x720 window. Check the other in-game screens for the same fault at 1280x720 and 1366x768.

## Outcome

One fault found and fixed: the Training page scrolled (153 px at 1280x720, 128 px at 1366x768) with "Next drill" and "Back" off screen. The panel now takes the whole right column, and keys, history and Back share the row under the arena (`src/ui/styles/training-layout.css`).

Tests: `tests/repo/training-fit-720-css.test.ts` (fails on the old CSS) and the in-viewport assertions added to `tests/e2e/training-panel.spec.ts` (inside an existing untagged test, so it stays in the long gate).

Screenshot of the fixed page at 1280x720: docs/qa/training-fit-720-1229.png.

No fault seen: Versus character select (1v1, 2v2, 3v3; the two-player 3v3 keys row below the fold was already recorded on 2026-12-27), World Tour pick and stage map, Online start and lobby demo, pause menu, round win, loss and draw cards, match win, Board.

Left over: a used Training page (full input history) still scrolls about 42 px, and the "Motion:" line sits on the bottom edge of the window. Cause not identified.

Not checked: the match loss and draw result pages (the runs did not reach them), and the real Online matched pick state (only simulated, where "Your name", "Show open games" and "Back" were below the fold).
