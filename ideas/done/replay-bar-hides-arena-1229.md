---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Replay Viewer: the control bar is laid over the bottom of the fight

## Goal

While a replay plays, the whole arena and both input lists are visible above the bar.

## Files

- `src/game/app/replay-viewer.ts`
- `src/ui/styles/replay-share.css`

## Outcome

Real: the arena ran to the bottom of the window, so the fixed bar (149 px at 1280x720) hid the lowest fifth of the floor.

- The arena now ends at the bar's measured height, with a band at each side for the two input lists. Phaser is refitted as
  soon as that box changes.
- The Recent list stays as it is: with the side bands the width already limits the arena at 1280x720, so collapsing the list
  would gain nothing and add a click.
- The paste box no longer touches "Load pasted text".
- Training's "Race my ghost" is the one "Ghost" button, not a list. Its saved fights now name who fought.

Test: `src/game/app/replay-viewer-fit.dom.test.ts`.

Not checked: windows 500 px high or less, and browser zoom of 200%.
