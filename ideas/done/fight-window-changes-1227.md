---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---
# Clicking the full screen button in a fight no longer lets the next attack key drop out of full screen

## Goal

Find out whether a fight stays playable and correctly drawn when the player resizes the window, enters or leaves full screen,
changes Display Size from the pause menu, or changes browser zoom during the fight. Window sizes set before a fight are already
covered. Fix faults a player would notice. A clean result is valid.

## Files

- `src/game/boot/presentation.ts`
- `src/game/boot/presentation.dom.test.ts`

## Outcome

One fault found and fixed. A click left the full screen button focused, and Space and Enter are attacks, so the next attack
pressed the button again and left full screen. The button now cancels the mouse press's focus change; the click still toggles,
and Tab can still reach the button. Test: `src/game/boot/presentation.dom.test.ts` (failed without the fix, passes with it).

Measured in a real fight on the PC (headless Chromium, software graphics, temporary specs since deleted):

- Old behaviour (the fix's cancel ignored by the page): after the click the button held focus, and Space left full screen.
- With the fix: after the click nothing held focus, and Space and Enter kept full screen. F left and entered it, the button
  left it, and Space afterwards stayed windowed.
- Window 1280x720 to 1920x1080, 900x700 (letterboxed), 2200x800 (wider view) and back, live: the picture kept its shape, the
  life bars, timer and action bar stayed inside it, both heroes stayed in view, no scrollbars, the fight was not paused or
  restarted, ticks per rendered frame stayed level, and a new key press moved the hero.
- Paused, then resized to those sizes: the pause menu stayed centred, the fight stayed paused and resumed normally.
- Browser zoom stood in for by device metrics at 150, 200 and 67 percent and back: same result, no console errors.
- Display Size cannot be changed mid-fight: the pause menu has Resume, Restart, Give up and Quit to menu only.

Not proven: real operating system full screen and real browser zoom (headless only); console errors during the live (unpaused)
resizes, which that run did not assert; whether a walk key held through a click on the full screen button keeps walking
(hits on the hero confused the measurement).

Seen, not fixed (read from the style rules, not a during-fight change): in a window taller than 16:9 the first-fight card is
placed from the window's bottom edge, so it sits over the action bar for its few seconds (seen at 900x700).
