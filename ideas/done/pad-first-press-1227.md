---
status: done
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
- `src/game/platform/input/pad-used.ts`
- `src/game/scenes/arena-input.ts`
- `src/ui/pad-nav.ts`
- `docs/qa/first-press-mouse-pause-1227.png`
- `docs/qa/first-press-friend-picker-1227.png`

## Progress

- 2026-12-28: filed.
- 2026-12-28: the rule below, with tests.

## Outcome

- Rule: Start on Player 1's own gamepad is theirs (pause) unless Player 1 plays by keyboard. "Plays by keyboard" is what they first played this fight with, else what they last used this session: a key (menus included; not Escape, browser shortcuts, F keys or typing in a field) or a gamepad press in a menu or a fight.
- Mouse only so far (no key, no gamepad): Start pauses and the join prompt names only the join key. It offers Start on a gamepad once Player 1 presses a key. A solo pause lost to the join picker was judged worse than a friend waiting for that first key.
- Keyboard player who has pressed no key yet in the fight: their pad counts as Player 1's only on the third separate press, so a friend's one or two other buttons do not cost the join. The pad drives the hero from the first press, so switching needs no join picker.
- The two goals meet only at Start: a player who switches in mid fight and presses Start before two other separate presses (a stick held without letting go is one) gets the hero picker; B leaves it. A friend who presses three other buttons first is still taken for Player 1.
- Tests: `src/game/app/join-in-pad.dom.test.ts`. Three fail on the old code: mouse-only pause, Escape and field typing, the friend's other buttons first.
- The friend's other buttons still move Player 1's hero and switch the action bar to pad names, as before; only who owns Start changed.
- Real game, scripted gamepad, live fight, on the PC: three cases passed (run `20261228-085353-short-8553b0`). Pictures: `docs/qa/first-press-mouse-pause-1227.png`, `docs/qa/first-press-friend-picker-1227.png`.
- Not proven: real gamepads.
