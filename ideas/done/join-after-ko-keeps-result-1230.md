---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A second player cannot throw away a decided Versus fight

## Goal

The "Press to join in" prompt and its hero picker stayed up during the K.O. banner. Joining then restarted the fight, so
the result screen never showed and a win did not count towards retiring the menu's pointer for new players. Versus
against the computer is the only mode that offers a join; it writes no objectives or run progress, and the recorded
replay was already saved when the fight was decided.

## Outcome

The offer is withdrawn (and an open picker closed) as soon as the fight is decided; the results page offers it again.
Test, seen failing first: `src/game/app/join-in-decided.dom.test.ts`. No browser run.

## Files

- `src/game/app/join-in-screen.ts`
- `src/game/app/arcade-versus.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-replay-kept.test.ts`
