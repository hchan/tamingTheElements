---
status: in-progress
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: backend-session
parent: online-lobby
---

# Backend ask: lobby endpoints

Goal: send the backend session the needs (presence list, create/join, room expiry, SIM_VERSION handshake check, rate limits, no accounts) with evidence and no URLs; do not tell it what to change. Acceptance: backend reply recorded here.

Status 2026-11-28: request text below is ready to send; no backend reply is recorded in ideas/ or git log yet. Move to done/ when the reply is pasted under "Backend reply".

## Request text (to send; no URLs, hosts or credentials)

Context: the client has a lobby codec (`src/game/net/ws/lobby-protocol.ts`, frames `0x24`-`0x27`, written to match relay tag `relay-v1.2.0`) and a fake relay is planned for client tests. Before the lobby screen is built, please tell us what the hosted backend actually supports. Evidence from our side (docs/ONLINE-PROTOCOL.md, sections 2, 4, 4b, 5):

1. Presence list. We send `LOBBY_LIST` and expect `LOBBY_ROWS` (newest first, at most 20, no paging, each row carries code, host name, `simVersion`, `flags`). Our assumed limit is 1 list per 2 s per connection, answered by `0x0009` with `retryAfterSec` and no close; clients poll no faster than every 5 s. Question: does the hosted backend implement the list, and with which limits?
2. Create and join. `ROOM_OPEN` (nameLen 1 to 16) makes a public room, answered by `ROOM_CREATED`; `ROOM_JOIN` with a row's code is unchanged; `ROOM_LEAVE` by the host closes its open room. Assumed cap about 200 public rooms, over it `0x0008`. Question: which of these exist on the hosted path, and what is the real public-room cap?
3. Room expiry. The relay core uses a 10 min room life (`ROOM_TTL_MS`) and 2000 rooms (`MAX_ROOMS`); the doc marks the hosted values as an estimate. Question: what are the hosted room TTL and cap, and is an open public room removed from the list the moment it expires or fills?
4. SIM_VERSION handshake. HELLO carries `simVersion u16`; a different version in one room is ERROR `0x000A sim-mismatch`, but the doc notes the version is not checked at QUEUE_JOIN (a mismatched client just stays queued). Question: is `simVersion` checked at `ROOM_OPEN`/`ROOM_JOIN`, and can a row with another version be hidden from, or flagged in, the list so a player never joins a game that cannot start?
5. Rate limits. Documented chat bucket is burst 3, 1 line/s. For match traffic the doc (section on recommended options) computes about 36 inbound frames/s per match at `batchEvery` 3 (computed estimate, harness) against a stage throttle placeholder of rate 10, burst 20. Question: what throttle is deployed now, and what are the per-connection limits for connects, list calls and frames?
6. Accounts. The client sends only an anonymous guest session (`POST /session` kind guest, 24 h) and a display name of 1 to 16 characters. Question: is any name moderation or uniqueness applied server-side, and is anything needed from the client before the lobby is switched on (WELCOME `caps` bit 1, value 2)?

Please answer per number, and say which items are not built. We do not prescribe changes.

## Backend reply

(none recorded yet)
