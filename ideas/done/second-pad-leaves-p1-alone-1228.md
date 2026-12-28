---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---

# A friend's gamepad leaves Player 1's hero alone, and a player who switches to the gamepad can pause with it

## Goal

In a fight a friend can join:

1. Before the friend has joined, their other buttons and stick must not move the hero of a Player 1 who is using the keyboard.
2. A Player 1 who switches from keyboard to gamepad mid-fight must get Start back for pausing.

One person with one pad must never lose control.

## Files

- `src/game/platform/input/pad-join.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/scenes/arena-input-pad-loss.test.ts`

## Outcome

Both gaps were there. The second was wider than filed: once a key had been pressed in a fight, no number of pad presses gave the switcher Start.

The rule, which only matters while a friend can join and Player 1 plays by keyboard (also written in `pad-join.ts`):

- While a Player 1 key is held, and for 1 second after one is pressed, the pad does nothing in the fight. Start on it still opens the friend's picker.
- After that the pad drives the hero, and three separate presses with no key between make it Player 1's, so Start pauses. Their next key undoes that.
- A Player 1 who came by pad, a player with no join on offer and a friend on a second pad are as before.

Kept on purpose: Start before three other presses on a pad not yet Player 1's opens the friend's picker (B leaves it). "Start on a gamepad" is how the prompt tells a friend to join, so the two cannot be told apart. Player 1 stays on the first connected pad, as in the menus, not the first pad used.

Known limits: a friend who touches the only pad while Player 1's keys have rested for over a second still moves the hero (that looks the same as a player switching); a player switching within a second of a key waits out the rest of it; with two pads plugged in, only the first drives Player 1, as before.

Tests: `src/game/app/join-in-pad.dom.test.ts` (four failed before the change: held key, keys just used, switcher's Start, next key hands Start back). No screen changed, so no browser run. Not proven: real gamepads.
