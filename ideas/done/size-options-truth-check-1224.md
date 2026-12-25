---
status: done
priority: medium
added: 2026-12-24
class: bug
sim: no
size: S
---

# size-options-truth-check-1224

Goal: check that a desktop player who changes Display Size, browser zoom or the window can still read and reach everything, and fix what is really broken. Desktop only.

Files: src/game/boot/presentation.ts, src/game/boot/presentation.dom.test.ts, src/ui/styles/tour-pick.css, src/ui/styles/picker-compact.css, src/ui/styles/main/02-menu-controls.css, src/ui/styles/main/23-help-polish.css, tests/repo/size-options-narrow-css.test.ts

Acceptance: each fix has a test that fails without it; layout cells are measured in a browser or marked unproven.

## Progress

- Fullscreen showed only the canvas: every DOM layer over the fight (pause dialog, fullscreen button, keys hint, join-in box, first-fight card, lesson card) was left out. Fix in `src/game/boot/presentation.ts`.
- World Tour picker hero names clipped at the smaller Display Sizes (1280x720 Smallest): the page cap follows the Display Size font, the columns do not. Fix in `src/ui/styles/tour-pick.css`.
- Versus picker at 1024x768 Largest: option labels overlapped and hero names clipped. Fix in `src/ui/styles/picker-compact.css`.
- Replay Viewer at 640x360: the bar covered Copy replay text and Copy replay link. Fix in `src/ui/styles/main/02-menu-controls.css`.
- Hero panel name row ran off the panel (640x360, 1024x768). Fix in `src/ui/styles/main/23-help-polish.css`.
- The four CSS fixes are pinned by `tests/repo/size-options-narrow-css.test.ts`.

## Outcome (2026-12-24)

Five fixes, listed above. Tests: `src/game/boot/presentation.dom.test.ts` (fullscreen) and
`tests/repo/size-options-narrow-css.test.ts` (the four layout fixes). A browser run on the PC passed 20 of 20 checks at
640x360, 853x480, 1024x768, 1280x720, 1920x1080 and 2560x1080: the pickers and the Replay Viewer no longer overlap, the
pause dialog shows in fullscreen, fullscreen ends on leaving a fight, and clicks on a 2560x1080 fight land, also after a
resize. Still clipped: some hero names at 640x360 (see
[size-options-leftovers-1224](../brainstorm/size-options-leftovers-1224.md)).
