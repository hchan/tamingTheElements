---
status: done
added: 2026-12-27
priority: medium
class: bug
size: small
sim: no
---
# Player 2 can pause from their gamepad, and their slash and quote keys stay in the game

Every action Player 1 has in a local two-player fight was checked against Player 2's keys and gamepad.

## Outcome

Two gaps were fixed. Tests: `src/game/input/local-two-every-move.test.ts` and `src/game/scenes/arena-second-pad.dom.test.ts`.

- Start on Player 2's gamepad did nothing. Arena never read that pad between sim ticks and the second agent had no pause
  effect. It now pauses and resumes like Player 1's. Shift-P still pauses once, not once per player.
- Player 2's `/` (Run) and `'` (Cleanse) are Firefox's Quick Find keys and were not kept from the browser. They now are,
  except while typing in a field. This comes from the known Firefox shortcuts and was not checked in a real browser.

| Action | P1 key | P2 key | P2 gamepad | Works for P2 | Shown to P2 |
|---|---|---|---|---|---|
| Move | WASD, arrows | IJKL | stick, d-pad | yes | Help, key sheet |
| Attack | 1, Space | U | A | yes | Help, key sheet, bar |
| Second attack | 2, Enter | O | B | yes | Help, key sheet, bar |
| Snag (some heroes) | C, or the attack | U or O, the hero's Snag attack | A or B | yes, then Cleanse escapes | bar; Help has no P2 row |
| Dash | E, 7 | Y | RB | yes | Help, key sheet |
| Guard | Q, 6 | N | LT | yes | Help, key sheet |
| Super | X, 5 | B | RT | yes | Help, key sheet |
| Weather | R, 4 | T | X | yes | Help, key sheet |
| Charge (melee) | H, 8 | G | R3 | yes | Help, key sheet |
| Trap | Z, 3 | M | Y | yes | Help, key sheet |
| Element | V, - | ; | L3 | yes | Help, key sheet |
| Cleanse | = | ' | Back | yes | Help, key sheet |
| Run | `, Tab | / | Home | yes (no Tab, by design) | Help, key sheet |
| Bench Heal | [ or Down+Element | ] or Down+Element | Down+Element | yes | Help, key sheet |
| Tag | 9 | . | LB | yes, a tap between ticks too | Help, key sheet |
| Tag 2 | 0 | , | right stick + LB | yes | Help, key sheet |
| Assist | off | off | off | by design (G is P2's Charge) | not promised |
| Pause | Shift-P | Shift-P (shared) | Start | yes, was broken | Help, pause dialog |

Both players pressing at once each send only their own command. A Player 1 key rebound onto a Player 2 key drops out
for Player 1, who keeps a default key.

## Tests

- `src/game/input/local-two-every-move.test.ts` drives the real agents built for the fight into a real match.
- `src/game/scenes/arena-second-pad.dom.test.ts` checks that each Arena frame reads both pads.

## Files

- `src/game/input/keyboard-agent.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/Arena.ts`
- `src/game/input/local-two-every-move.test.ts`
- `src/game/scenes/arena-second-pad.dom.test.ts`
- `src/game/scenes/arena-input-effects.test.ts`
