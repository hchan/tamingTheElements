---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: backend-session
parent: online-lobby
---

# Backend ask: lobby chat channel

Goal: ask the backend session whether lobby chat can share the match relay path; record the answer. Evidence, no URLs.

## Evidence (from docs/ONLINE-PROTOCOL.md sections 4a and 4b; facts from the repo, no live measurements)

- CHAT `0x70` today is match-scoped: `matchId u8` (relay-assigned, 1..255, never 0), `chatSeq u8`, `n` 1-120 UTF-8 bytes. A line from a sender not in a match, or with a different `matchId`, is a silent drop (outcome `stale`). So a pre-match line (host and joiner sitting in a room before MATCH_START) has no `matchId` to carry.
- The relay forwards a line to the one peer and never echoes. There is no fan-out and no channel id.
- Limits: token bucket per sender per match (burst 3, 1 line/s, estimate), 100 lines per match, tagged ERRORs `0x0001`, `0x0009`, `0x000D`, `0x000E` with `detail = 0x7000 | chatSeq`, no close. Counts-only logging (no text, no length).
- Capabilities: WELCOME `caps` bit0 = chat, bit1 = lobby (relay tag `relay-v1.2.0`). Both off by default, operator-enabled. Chat-off means `0x70` is bad-frame and close 4001.
- Lobby: `ROOM_OPEN`, `LOBBY_LIST` (1 per 2 s, at most 20 rows, about 200 public rooms), `ROOM_JOIN`, `ROOM_LEAVE`, `ROOM_PEER` (peer joined or left). Room expiry and the 10 s disconnect grace are server-side.
- Client wire stays one transport; the client cannot show a lobby chat the relay would reject with a socket close.

## Message for the backend session (paste as is; no URLs, hosts, ids or credentials)

> Subject: lobby chat, can it share the 0x70 path? Questions only, you decide the design.
>
> Context. We are planning two chat surfaces in the lobby: (A) pre-match chat between the two players of a room, from ROOM_PEER "joined" until MATCH_START; (B) optionally a public channel visible to everyone listed in the lobby. Today `0x70` carries `matchId` (1..255) and is a silent `stale` drop outside a match, and is forwarded only to the single match peer.
>
> Questions.
> 1. For (A): can the relay accept `0x70` while the sender is in a room with a peer but before a match exists? If so, what should `matchId` be on the wire (we only know that a relay-assigned id is never 0), and does the rate bucket and the 100-line cap carry over into the match or reset?
> 2. For (A): when the room has no peer yet, what answer do you want for a line (drop, or tagged `0x000E`)?
> 3. For (B): is a many-to-many channel in scope for the relay at all (fan-out cost, connection count, moderation, abuse reporting), or should it be a separate capability bit, a later phase, or never? Which of those do you prefer?
> 4. Capabilities: should (A) ride the existing chat bit (bit0) and (B) get its own bit, or do you want one lobby-chat bit tied to the lobby bit (bit1)?
> 5. Limits: what per-sender rate and per-connection caps would you accept for pre-match lines? We assume the existing counts-only logging (outcomes sent, rate, bad, cap, away, stale) and no text stored.
> 6. Version: does this stay `PROTOCOL_VERSION` 3 as a MINOR capability-gated addition, and which relay package version would carry it?
>
> What we will do meanwhile. Client-side, the pre-match dock stays hidden unless WELCOME says chat and lobby are both on. Nothing in the client changes until you reply. Please send the answer as a short note and we will record it in the idea file and in ONLINE-PROTOCOL.md.

## Backend reply

Pending. Recorded here when received (acceptance: reply text, date, and the wire decisions for questions 1 to 6). Until then chat-lobby-01 treats pre-match chat as not available.

## What shipped

Shipped 2026-11-28: the backend ask is drafted above with repo evidence (no URLs, hosts or credentials). The backend reply is still pending and is recorded under "Backend reply" when it arrives; chat-lobby-01 stays blocked on it.
