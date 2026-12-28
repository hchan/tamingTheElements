---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A message at the wrong moment leaves an Online fight alone

## Goal

In an Online match, a well-formed message that arrives at the wrong moment (late, repeated, out of order, or never asked for) must
not end, freeze or change a running fight, nor strand a player on a screen. Known gap to start with: an unasked "agreed" result
answer in the middle of a fight is still believed. Then try each message kind the client accepts, from the relay and from the
other player, in each phase. A clean result is valid.

## Files

- `src/game/net/ws/bad-messages.test.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/transport.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-logic.test.ts`
- `src/game/app/online-quick-flow.ts`
- `docs/ONLINE-CLIENT.md`
- `docs/ONLINE-PROTOCOL.md`

## Progress

- OPEN slice: table of message by phase, failing tests first, then the smallest fix for each.
