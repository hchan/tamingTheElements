---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The result screen says when the computer gave up

## Goal

When a computer opponent gives up, the fight stops at once and the result screen shows a plain win. Nothing says why, so it
looks like a fault. Say it in plain words on the result (one short line, for example "Rokcore gave up."), and to screen readers.

## Files

- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-setup.test.ts`
- `src/game/app/arcade-results-view.ts`
- `src/game/app/arcade-results-view.test.ts`

## Acceptance

- Versus: a win because the computer gave up says so; a knockout, a win on time and an Online result do not.
- World Tour, Daily, Ladder and Survival either say it as well or have a written reason why not.
- A test drives the real give-up path to the result and fails without the change.
- One real-game picture of the result screen, readable at 1280x720.
