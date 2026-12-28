---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# A stalled Online connection attempt is given up in time to try again

## Goal

The ticket request has no time limit, and the wait for the server's welcome is 10 seconds, as long as the relay keeps a dropped
player's place. One attempt that hangs, instead of failing, can use up the whole window and lose the fight, or leave a player who
presses Find match waiting without an answer.

## Files

- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/online-client-handshake.ts`
- `src/game/net/ws/online-handshake.ts`

## Progress

- OPEN slice: limit each attempt, with tests for a request and a socket that hang.
