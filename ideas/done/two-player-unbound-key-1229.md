---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Two players on one keyboard never leave a Player 1 action without a key

## Goal

Check whether, after rebinding, a Player 1 action could have no key in a local two-player fight.

## Outcome

Real. With Primary Ability moved to E and 7, and Dash bound to Y (a Player 2 key), Dash had no key in the fight. Such an
action now gets one spare key, which the pick screen's Player 1 list shows for the actions it lists. An action the player
already left without a key stays that way. Test, seen failing first: `src/game/input/local-two-unbound.test.ts`.

That list omits Cleanse, Run Away / Run Towards and Bench Heal (before and after this change).

## Files

- `src/game/input/local-two.ts`
