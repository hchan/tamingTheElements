---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Leaving a fight closes all of it, and an Online fight that cannot start tells both players

Stability hunt. `destroyArenaParts` stops at its first throw, so later views keep their listeners and sounds into the next
fight. When Phaser refuses to start an Online fight an empty `#game` box stays on the page and the opponent is told nothing.
The other teardown paths (HUD, board, replay viewer, results) get the same check.

## Files

- `src/game/app/online-arena.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-flow.test.ts`
- `src/game/app/online-start-fail.dom.test.ts`
- `src/game/scenes/arena-teardown.ts`
- `src/game/scenes/arena-teardown.dom.test.ts`

## Outcome

Done. Every part of the arena teardown now closes on its own and each fault is logged once
(`src/game/scenes/arena-teardown.dom.test.ts`). When Phaser refuses to start an Online fight, or the player leaves while it
is still loading, the empty box goes, the player is told and can go on, and the opponent hears it at once
(`src/game/app/online-start-fail.dom.test.ts`; both tests failed before the change).

Checked and left alone: HUD teardown, Board shutdown and the replay viewer (Board fights get new Arena and HUD instances,
and Phaser clears the display objects itself). Not checked in a browser.
Follow-up: `online-game-closed-by-guard-tells-opponent-1228`.
