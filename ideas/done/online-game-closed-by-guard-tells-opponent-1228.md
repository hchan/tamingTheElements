---
status: done
added: 2026-12-28
priority: low
sim: no
class: bug
---

# An Online fight that stops on an error screen tells the opponent at once

`guardGame` closes a game that throws inside a frame (missing fighter art, `Arena.create` throwing) and shows the "game
stopped" screen. In an Online fight nothing is sent to the opponent: they wait for the start or silence timeout (up to
30 s) unless the player presses Back, which does tell them. The fix is for the Online screen to hear that its game was
closed by the guard and leave the fight the same way `startQuickArena` does when Phaser refuses to start.

Found by reading the code, not reproduced.

## Files

- `src/game/boot/game-guard.ts`
- `src/game/app/online-arena.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-game-stopped.dom.test.ts`
- `src/game/app/online-leave-packet.test.ts`

## Outcome

The guard now emits `STOPPED_EVENT` as it closes a game, and the Online screen leaves the fight on it: opponent told once
and at once, client closed, the error screen and its way back left as they are. A player whose game stops mid fight records
the loss, as pressing Back did; after the match is decided nothing is sent and no result changes.

Tests: `src/game/app/online-game-stopped.dom.test.ts` (seen failing before the fix) and, for the receiving side of the
hand-made forfeit, `src/game/app/online-leave-packet.test.ts` (accepted with no session yet, at tick 0 and some ticks in).

Not checked in a browser.
