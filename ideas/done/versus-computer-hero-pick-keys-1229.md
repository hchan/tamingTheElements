---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The pick keys and pad choose the computer's hero once it is aimed

## Goal

In Versus against the computer, after choosing the computer's row ("Next pick goes to the computer") Space, gamepad A, E/Y and Q/B still acted on your own team, so Space with your team full started the fight.

## Acceptance

- Against the computer, the pick, random and cancel keys act on the aimed team, as a tile click and the Random button do.
- Two players: each player's keys stay on their own team.

## Outcome

Fixed in `src/ui/screens/roster-view.ts`. Test: `src/ui/screens/roster-view-aim-keys.dom.test.ts` (failed first). Not checked in a browser or with a real gamepad.
