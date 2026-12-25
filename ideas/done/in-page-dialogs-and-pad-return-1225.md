---
status: done
priority: medium
added: 2026-12-24
class: bug
sim: no
size: M
---

# In-page dialogs instead of browser alert/confirm, and a gamepad that comes back keeps working

## Problem

Items 6, 10, 14 and 15 of `ideas/brainstorm/gamepad-screens-leftovers-1224.md`:

- The Garrison and Settings import use the browser's alert and confirm boxes, which a gamepad cannot answer and which look foreign.
- A pad that comes back under a different index is not picked up again in the same fight or picker.
- The menu keys take the first visible modal, not the topmost one.
- The LB/RB hint on the Versus page is hidden when playing the computer.

## Plan

One small shared in-page dialog; a shared seat table so a returning pad goes to its own player; the topmost modal; a gamepad line
shown against the computer. Each with a test that fails without it.

## Outcome

All four claims held when checked in the code. Proven in unit and DOM tests, and in a browser on the PC on 2026-12-24 with a
scripted gamepad (both dialogs, and the Versus pad line at 1280x720 and 1920x1080); no real gamepad tried.

- One in-page `alertdialog` (`src/ui/in-page-dialog.ts`) replaces the Garrison and app-flow alert and the Settings import confirm.
  The tester panel keeps its own confirm. Tests: `src/ui/in-page-dialog.dom.test.ts`, `src/ui/screens/garrison.dom.test.ts`,
  `src/game/app/flow-screen-table.dom.test.ts`, `src/ui/screens/settings-import.dom.test.ts`,
  `src/ui/screens/settings-transfer-controls.dom.test.ts`, `src/ui/screens/settings.dom.test.ts`.
- A pad that returns under another index goes back to its own side and never takes the other player's pad
  (`src/game/platform/input/pad-select.ts`). Tests: `src/game/platform/input/pad-select.test.ts`,
  `src/ui/screens/pick-input.dom.test.ts`, `src/game/scenes/arena-input-pad-loss.test.ts`.
  Limit: when both sides lost pads of the same model, the first side asking gets the returning one.
- The menu keys take the topmost modal. Test: `src/ui/pad-nav-pads.dom.test.ts`.
- Versus against the computer shows the gamepad line under the picker. Test: `src/ui/screens/arcade-versus-form.dom.test.ts`.
  Its layout at 1280x720 has not been looked at.

