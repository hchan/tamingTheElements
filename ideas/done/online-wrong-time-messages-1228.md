---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# An unasked "agreed" or a late "busy" no longer breaks an Online match

## Goal

In an Online match, a well-formed message that arrives at the wrong moment (late, repeated, out of order, or never asked for) must
not end, freeze or change a running fight, nor strand a player on a screen. Known gap to start with: an unasked "agreed" result
answer in the middle of a fight is still believed. Then try each message kind the client accepts, from the relay and from the
other player, in each phase. A clean result is valid.

## Files

- `src/game/net/ws/bad-messages.test.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/transport.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-logic.test.ts`
- `src/game/app/online-quick-rematch-lapse.dom.test.ts`
- `src/testing/net/online-client-match.test.ts`
- `src/testing/net/ws-int/online-client-binary.int.test.ts`
- `tests/repo/live-match.test.ts`
- `docs/ONLINE-CLIENT.md`
- `docs/ONLINE-PROTOCOL.md`
- `ideas/done/online-wrong-time-messages-1228.md`

## Progress

- DONE slice: message by phase, failing tests first, then the smallest fix for each.

## Outcome

Tests: `src/game/net/ws/bad-messages.test.ts`, `src/game/app/online-quick-rematch-lapse.dom.test.ts`,
`src/game/app/online-quick-logic.test.ts`. Fixed, each with a test that failed first:

- An unasked "agreed" result answer stopped our fight packets, so the fight froze. "Agreed" and "waiting" are now believed only after
  we reported a result. An unasked "disagreed" is still believed: the service sends it when the two games differ.
- Giving up on a rematch just as the opponent accepted threw the player off the hero pick with "busy".
- If that "busy" arrived before the match start, its error box stayed over the hero pick.

The peer cannot send a result answer, a match start or an opponent notice: the relay only passes on fight packets, pause, setup and
chat. A fault by the peer never gives the peer a win.

| Message | Phase | Result |
|---|---|---|
| result answer "agreed" or "waiting", unasked | pick, fight | ignored (fixed for "agreed") |
| result answer "disagreed", unasked | fight | ends the match, as documented |
| ERROR busy | pick, fight | ignored (pick fixed) |
| MATCH_START, same match again | fight, reconnect | same match goes on |
| queue, room, welcome, pong, rematch notice | fight | ignored |
| opponent status, fight packet, pause of an earlier match | fight, search | ignored |
| rematch notice | before the result screen | ignored |

No server change is asked for.

Unproven or unchanged, nothing run against the real service or in a browser:

- The service was never seen sending these out of order.
- A MATCH_START for a different match that nobody asked for would still replace a running fight; an honest service has no path to it.
- An opponent "disconnected" notice that overtakes "back" would leave the "connection dropped" line up (the fight goes on).
- Other ERROR codes on the hero pick or the result screen still end that screen.
