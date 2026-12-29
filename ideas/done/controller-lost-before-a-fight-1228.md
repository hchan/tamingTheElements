---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A gamepad pulled out before the fight, and a button already held on a second one

## Goal

1. A gamepad pulled out while the versus splash or the loading screen is up leaves the player with a running fight and nothing
   in hand. The fight starts paused, only when the pad that went was the one in use.
2. Player 1 taking up a second gamepad with a stuck or held Start does not pause the fight. A button already down when a pad is
   first read counts as nothing until let go.

## Files

- `src/game/platform/input/pad-used.ts`, `pad-hand.ts`, `pad-join.ts`
- `src/game/scenes/arena-input.ts`, `Arena.ts`
- `src/ui/pad-nav.ts`, `src/game/app/join-in-pad.ts`

## Acceptance

Each fault has a test that fails without the fix.

## Outcome

Both faults were real; each test below failed before the fix.

- Pad pulled before the fight: pads with a pressed button are followed from screen to screen (`followPads`, fed by
  `pad-nav.ts`), and the fight asks once it can pause (`padsAtStart`, `ArenaInput.checkPads`). One player: the pad in hand,
  only while they play by pad. Two players: either pad. A key or click on a menu page forgets a lost pad, and one plugged back
  in does not pause. A pad brought into a fight and pulled before its first press there now pauses too. Online fights are
  unchanged: the pause toggle already does nothing there. Test: `src/game/app/arena-pad-lost-before-fight.dom.test.ts`.
- Held or stuck button: `createPadSettle` (`pad-hand.ts`) hides a button that is down at a pad's first reading until it is
  let go. The d-pad is left alone, as the stick is: a direction held into the start of a fight moves the hero at once.
  Test: `src/game/app/solo-second-pad.dom.test.ts`.
- A second pad connected, or plugged back, with Start held opened the join-in hero picker. `join-in-pad.ts` now reads Start
  through the same `createPadSettle`. Test: `src/game/app/solo-second-pad.dom.test.ts`.

So a button other than the d-pad held while a pad is first read does nothing until pressed again. That includes a friend's
first Start on a pad the browser only reveals on that press. Not checked with a real gamepad.
