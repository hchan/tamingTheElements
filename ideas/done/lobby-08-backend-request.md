---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: backend-session
parent: online-lobby
---

# Backend ask: lobby endpoints

Goal: send the backend session the needs (presence list, create/join, room expiry, SIM_VERSION handshake check, rate limits, no accounts) with evidence and no URLs; do not tell it what to change. Acceptance: backend reply recorded here.

## Request to the backend session

Needs, stated as needs (the backend decides how). Evidence is from this repo's docs; no addresses are quoted.

1. **Presence list.** Clients need a list of open, joinable games (host display name, created time, flags) that updates without polling every second. Evidence: today a player can only join with an out-of-band room code (`src/game/net/relay.ts`, `docs/ONLINE-PROTOCOL.md`).
2. **Create and join.** One client path for a listed game and a private room code, so the existing code route stays the private-game route. Evidence: `docs/ONLINE-PROTOCOL.md` room rules, ERROR `0x0006 no-room`.
3. **Room expiry.** Open rooms expire after 10 min today; the lobby needs the list entry to disappear with the room, and a rejoin window (the disconnect grace is 10 s [choice] in `docs/ONLINE-PROTOCOL.md`). See lobby-06.
4. **SIM_VERSION handshake before listing as joinable.** `simVersion` (u16) rides in HELLO and MATCH_START; a mismatch is ERROR `0x000A sim-mismatch`. Need: a game is listed only for clients with the same `SIM_VERSION` and flags, so a player never sees a game they cannot start.
5. **Rate limits.** One match is about 36 inbound frames/s at `batchEvery` 3 and about 103/s at 1 [computed, `docs/ONLINE-PROTOCOL.md`], so list and presence traffic needs its own limit apart from match traffic; the stage throttle placeholder (10 req/s, burst 20) already cannot carry one match [estimate]. Live client tests stay under 150 client-sent frames/s total.
6. **No accounts.** Anonymous guest session and a client-chosen display name (lobby-05); no sign-in, no abuse/report yet.

Question back: which of these the current relay already covers, and what the lobby list would cost per connected client.

Backend reply: pending (to be pasted here by the coordinator when received).

## What shipped

The request above (six needs, evidence from the repo docs, no URLs) is written and ready to send to the backend session; the reply is still to be recorded under "Backend reply" (follow-up lobby-08b).
