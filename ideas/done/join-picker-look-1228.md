---
status: done
class: visual
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The friend's hero picker shows hero tiles with face, element mark and name

## Goal

When a friend joins a fight (J, or Start on a gamepad), the "Pick your hero" box shows plain white browser buttons on a black
strip. Give it the look of the game's other menus: hero faces, element marks that do not rely on colour alone, a clear focus
ring, and the join key's prompt in the same style. It must stay small enough that the running fight can still be seen, and keep
working by keyboard, mouse and gamepad.

## Files

- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen.dom.test.ts`
- `src/ui/styles/join-in.css`
- `docs/qa/join-picker-look-1228.png`

## Progress

- DONE slice: style the picker and the prompt, with real-game pictures.

## Outcome

The picker is a grid of small dark tiles, each with the hero's face, element mark and name, a coloured element edge and a gold
focus ring. Each button is named "Name (element)". The one-line prompt keeps its place and height and gains a thin bronze inner
edge. Picture: `docs/qa/join-picker-look-1228.png`. Test: `src/game/app/join-in-screen.dom.test.ts`.

Checked with real-game pictures on the PC at 1280x720, 900x700 and 800x1000, in a fight and on the results screen: no clipped
names, no tile outside the box, and each box covers no more area than the old one (at some sizes it is wider and shorter). Not
checked: a real gamepad in a browser, and forced-colours mode. Faces are 22 to 24 px, so dark heroes are read mostly by name.
