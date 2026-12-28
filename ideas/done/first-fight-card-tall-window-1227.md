---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---
# The first-fight tips card sits above the action bar in every window shape and Display Size

## Goal

The tips card a new player sees in the first fight is placed from the window's bottom edge, but the action bar is part of the
picture. When the window is taller than 16:9 (seen at 900x700) the picture has bands above and below, so the card sits over the
action bar while it shows. Place it from the picture instead, at every Display Size.

## Files

- `src/ui/styles/main/10-help-first-run.css`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `src/game/app/arcade-versus-hint-mount.dom.test.ts`
- `src/game/hud/touch-overlay.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/touch-overlay-lift.test.ts`
- `tests/repo/touch-css.test.ts`
- `docs/qa/first-fight-card-tall-window-1227.png`

## Progress

- DONE slice: place the card from the picture, with a test and before and after pictures.
- Cause: the card's `bottom` was a percentage of the window's box, but the action bar belongs to the 16:9 picture inside it.
- A second cause showed in the browser: in a small picture the bar's boxes stay 48 px and wrap to more rows, which CSS cannot
  work out, so the bar now tells `#game` how high it reaches.

## Outcome

The card is placed from the picture with `#game`'s container units, and goes higher when the bar reports a taller reach. In a
small picture it takes a tighter layout, and in a tall two-player window the key list stands under the top HUD while the card
shows. 1280x720 looks as before.

Picture: `docs/qa/first-fight-card-tall-window-1227.png` (900x700, after).

Tests: `src/game/app/arcade-keys-hint-layout.dom.test.ts` (failed on the old rules) and `src/game/hud/touch-overlay-lift.test.ts`.

Measured on the PC with a temporary spec, since deleted: the gap from card to bar is 3 to 8 px for one player in 1280x720,
1920x1080, 900x700, 800x1000 and 2200x800 at all five Display Sizes, and for two players in 1280x720, 900x700, 800x1000 and
1200x1000 at Largest and Smallest. Got it was clickable in each.

Limits: at 800x1000 and the Smallest size the picture is 500x281, so the card covers most of the arena while it shows, and the
two-player card also covers the round-win marks (it clears the life and Super bars by 8 px). Windows 500 px tall or less and
other two-player window sizes were not measured.
