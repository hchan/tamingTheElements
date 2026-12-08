---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby client state machine

Goal: pure state (open games, my hosted game, joining, expired, handshake mismatch SIM_VERSION) with tests against the fake relay. Depends on lobby-01, lobby-02.

Shipped: pure reducer `lobbyStep` in src/game/net/ws/lobby-state.ts (open games, hosted, joining, expired, protocol/sim mismatch, poll floor and ERROR 9 backoff) tested against the fake relay.
