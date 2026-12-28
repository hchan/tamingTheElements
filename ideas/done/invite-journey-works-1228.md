---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Open games on the Online screen lose no clicks and leave nobody waiting for a game that is gone

## Goal

Drive the Online open-games journey (host, join, pick, leave, come back) in dom tests and fix what a player would notice.

## Files

- `src/game/app/online-lobby.ts`
- `src/game/app/online-lobby-link.ts`
- `src/game/app/online-lobby-view.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/net/ws/lobby-state.ts`
- `src/game/net/ws/lobby-state.test.ts`
- `src/game/app/online-invite-journey.dom.test.ts`

## Outcome

Fixed on the Online screen's open games:

- A cancelled game is no longer listed back to its own host with a Join button.
- The list keeps each unchanged row, so a click or key press on Join is not lost to the once-a-second redraw, and focus stays.
- "Cancel my game" pressed just as somebody joins no longer shows the host "Something went wrong online" in place of the hero pick.
- A host whose list connection drops and comes back has the game opened again, instead of waiting for nobody.
- A status line that has not changed is not written again.

The screen has no invite link, code entry or clipboard action, so those steps of the journey have nothing to drive.

Tests: `src/game/app/online-invite-journey.dom.test.ts` (five of its six fail on the old source; the sixth is a guard) and
`src/game/net/ws/lobby-state.test.ts`.
