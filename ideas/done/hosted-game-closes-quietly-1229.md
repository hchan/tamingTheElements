---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---
# Find an opponent closed my open game without saying so.

A walk through the Online screen suggested, from reading the code, that a player who hosts an open game and then presses
"Find an opponent" loses the game without being told. A DOM test on the old code showed it: the leave frame was sent, the
open games panel went away and the status line read only "Connecting...".

The search still closes the open game. The status line now starts with "Your open game was closed." while that search
connects and waits. This covers a game that is opening, waiting, or has a player joining.

The reverse cannot happen on the live list: a search removes the list, so there is no Host or Join button while it runs.

## Files
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-model.ts`
- `src/game/app/online-quick-live.ts`
- `src/game/app/online-lobby-link.ts`
- `src/game/app/online-lobby.ts`

## Outcome
Fixed. Test: `src/game/app/online-quick-live-lobby.dom.test.ts` (the three "says so" cases failed on the old code). The same
file checks that no words about a game appear when there was none to close, and that no Host or Join is offered during a
search. Not seen in a real browser.
