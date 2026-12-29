---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The Objectives page says what is left in the last chapter, and a player who stays in an Online fight is told the other left even when frames are lost.

## Files

- `src/ui/screens/objectives.ts`
- `src/ui/screens/objectives-empty.test.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-flow.test.ts`
- `src/game/net/ws/transport.ts`
- `src/game/net/ws/peer-concede.test.ts`
- `src/game/app/online-leave-lost-1228.dom.test.ts`
- `docs/ONLINE-CLIENT.md`
- `ideas/done/objectives-and-leaving-say-what-happened-1228.md`

## Outcome

Objectives page. In chapter 5 (the last) it said only "No objectives at this time." It now says, once the Eternal Void is
beaten, "You completed the game!" and "You can still Enter Battleground and Enter Portal from the Garrison.", and before
that, "The dark menace still awaits you on the other side of the portal ...". Play reaches chapter 5 only by beating it, so
the second state needs a tester cheat or an edited or imported save. Test, seen failing without the fix:
`src/ui/screens/objectives-empty.test.ts`.

Online. The leaver's concede was one batch frame, so losing it left the player who stayed with no win while the leaver
recorded a loss. The leave is now also sent as a PAUSE frame with the forfeit flag (already in the protocol, the relay is
unchanged), and a stayer whose tab was in the background no longer reads "Your opponent left." before the concede that had
arrived. If every leaving frame is lost it cannot be told from a dropped connection, and no win is given. Test, seen failing
without the fix: `src/game/app/online-leave-lost-1228.dom.test.ts`. Not tried against the live relay.
