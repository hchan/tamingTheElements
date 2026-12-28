---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# A damaged or repeated message never breaks an Online fight

## Goal

An Online player may receive messages that are cut off, of the wrong type, repeated, late, or sent at the wrong stage (a fight
packet in the lobby, a rematch offer in a fight, a start after the end). Feed such messages through the real client modules at
each stage: connecting, lobby, waiting for the opponent, fighting, ended, rematch. Nothing may throw out of the message handler,
freeze the fight, move the game to a wrong screen, or silently change the fight. The player either plays on or sees a plain
message. Fix what a player would notice. A clean result is valid.

## Files

- `src/game/net/ws/bad-messages.test.ts`
- `src/game/net/ws/inbound.ts`
- `src/game/net/ws/transport.ts`
- `src/game/net/ws/lobby-codec.ts`
- `src/game/net/ws/text-codec.ts`
- `src/game/net/ws/online-client-handshake.ts`

## Progress

- OPEN slice: one table-driven test over the stages, and fixes for what it finds.
