---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Player 2's gamepad works the two-player pause menu

## Goal

In a two-player fight the pause menu has "Player 2 gives up" and its hint says a pad's B resumes, but only Player 1's gamepad
moved the focus, pressed or went back there. Player 2 could open and close the menu with Start and nothing else.

## Files

- `src/ui/pad-nav.ts`
- `src/game/app/pad-nav-two-player-pause.dom.test.ts`

## Outcome

Both players' pads, as the fight seats them, now work a two-player pause menu: `src/game/app/pad-nav-two-player-pause.dom.test.ts`
(the B and d-pad case failed before the fix). A button held as the fight pauses is still no press. Not tried with real gamepads.
