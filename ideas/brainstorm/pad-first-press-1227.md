---
status: idea
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---

# The first press on a gamepad goes to the right player

## Goal

Two known faults left by two-pads-one-computer-1227:

1. A solo player who used the mouse in the menus and presses Start first on their only gamepad gets the "join in" hero picker instead of the pause menu.
2. With a keyboard Player 1, a friend whose first press on their gamepad is not Start is taken for Player 1 if Player 1 has pressed no key yet in the fight.

Each needs a test that fails first. Start on a free gamepad must still let a friend join when Player 1 is clearly on another device.

## Files

- `src/game/platform/input/pad-join.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/app/join-in-pad.dom.test.ts`
