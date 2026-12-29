---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Press and Garrison files with no test of their own

## Goal

Test `press-queue.ts`, `garrison-cap.ts` and `settle-presses.ts` directly and fix any fault a player could meet.

## Outcome

One fault in `settle-presses.ts`: a key held since before the screen appeared could answer its button (spend a Tour continue,
start a stranger search) when the first auto-repeat came more than half a second after the button did. A repeat is now always
refused. Test: `src/game/app/settle-presses.dom.test.ts`. The other two files came out sound; tests in
`src/game/input/press-queue.test.ts` and `src/game/app/garrison-cap.test.ts`.

Unproven: no browser run and no real slow repeat delay.
