---
status: idea
class: visual
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The friend's hero picker looks like the rest of the game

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

- OPEN slice: style the picker and the prompt, with real-game pictures.
