---
status: done
added: 2026-12-29
priority: high
size: small
sim: no
class: bug
---

# A gamepad alone can read the whole Guide and can give up a button capture

## Goal

Two gaps for a player with only a gamepad.

1. The Guide is far taller than the window and its one control is Back, so the d-pad never showed most of it. Help skipped a few lines too.
2. Waiting for a new gamepad button could only be cancelled with Escape: every button is bindable, so any press was taken.

## Files

- `src/ui/pad-nav.ts`
- `src/ui/pad-scroll.ts`
- `src/ui/screens/pad-bindings-section.ts`
- `src/ui/pad-nav-scroll.dom.test.ts`
- `src/ui/screens/pad-bindings-cancel.dom.test.ts`

## Outcome

- Up and Down (d-pad or stick) on a page scroll it by three quarters of a window before focus would jump past text, and go on to the end before wrapping. LB and RB still jump between controls, and dialogs are unchanged. Test: `src/ui/pad-nav-scroll.dom.test.ts`.
- A button capture with a gamepad connected gives up after 8 seconds, leaves the action as it was and says so. The time does not run while no gamepad is connected. Test: `src/ui/screens/pad-bindings-cancel.dom.test.ts`.
- Before the fix a browser probe on the PC at 1280x720 found 175 of 216 Guide text blocks never on screen; with it a stubbed gamepad's Down showed all of them, and all of Help. No real gamepad was tried.
