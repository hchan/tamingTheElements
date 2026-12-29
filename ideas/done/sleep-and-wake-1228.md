---
status: done
added: 2026-12-28
priority: high
size: S
sim: no
class: bug
---

# A fight waits at the pause menu after the computer sleeps, and Online stops resting when the rest is over

## Goal

A computer that sleeps with the game open often sends no blur and no hidden-tab event, only a jump in time. Trace every screen through that and fix what breaks.

## Files

- `src/game/app/bonus-stage-pause.ts`
- `src/game/app/online-quick-kit.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/sleep-and-wake-1228.dom.test.ts`
- `src/game/platform/wake-watch.ts`
- `src/game/scenes/arena-pause.ts`

## Outcome

A fight that has a pause menu, and the Bonus Stage, are paused on waking (up to about half a second may run first). The Online resting screen reads the wall clock every 30 seconds, so Find comes back after a sleep past the end of the rest.

Test: `src/game/app/sleep-and-wake-1228.dom.test.ts` (three of its four cases failed before the fix).

Not proven on a real sleeping computer.
