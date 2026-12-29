---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A spare gamepad pulled out pauses a two-player fight, and prompts that only name keys to a pad player

## Goal

1. With two players in a fight, only losing a gamepad that drives a player pauses it, not a spare one that once had a button
   pressed. A friend's first Start on a new pad still opens the hero picker.
2. A prompt that names a keyboard key also names the pad button to someone on a pad, where a pad button does that action.

## Files

- `src/game/platform/input/pad-used.ts`, `pad-join.ts`
- `src/game/scenes/arena-input.ts`, `Cinematic.ts`
- `src/game/a11y/announcer.ts`, `src/ui/screens/objectives.ts`

## Acceptance

Each fault has a test that fails without the fix.

## Outcome

Both faults were real; the tests named here failed before the fix.

- Spare pad: the fight asked about every pad that had ever had a button pressed. It now asks about the pads the two seats
  play on (`playersPads`), for a pad lost before the fight and during it. A friend who joined by the keyboard has no pad to
  lose. One player: a pad left for another is spare too. Tests: `src/game/app/arena-pad-lost-before-fight.dom.test.ts`,
  `src/game/app/solo-second-pad.dom.test.ts`.
- Match-start announcement: also names the bound pause button once a pad has been used. Test:
  `src/game/a11y/pause-key-name.dom.test.ts`.
- Snag notice on Current Objectives: names the Snag pad button beside the key. Test: `src/ui/screens/objectives.dom.test.ts`.
- Story: a first pad press during the story renames "Skip (Enter)" to "Skip (B)" and rewords the page already up. Test:
  `src/game/scenes/cinematic-pad.dom.test.ts`.

Left as they are, no pad button does the action: Ctrl-M mute (Settings), "left or right arrow" on the assist chip (the pad
cannot focus the chip), Escape to cancel a key or pad-button capture.

Limits: in a two-player fight started from the menu with Player 2 on the keyboard, a spare pad pressed earlier is still
seated for Player 2 and pauses when pulled; the game cannot tell it from a player's pad. Not checked with a real gamepad,
and no screenshot was taken.
