---
status: idea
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

## Outcome

Open.
