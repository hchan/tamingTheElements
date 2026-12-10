---
status: done
added: 2026-11-17
sim: no
size: big
blocked-by: owner: broker choice (parked 2026-11-17)
priority: medium
---

# Online quick join with digit slots 0-9

Owner idea, 2026-11-17: besides the two-code host/join flow (kept as the secure manual option), offer a quick join: each player picks a digit 0-9 and two players who pick the same digit (0 and 0, 1 and 1, ...) are matched. Far less burden than exchanging two long codes.

Needs a rendezvous broker (two browsers cannot find each other alone); the WebSocket relay already carries the match. Options: a third-party broker or our own relay on AWS (see [online-lobby](online-lobby.md); `src/core/relay/` already does 6-char room codes, client rules in `src/game/net/relay.ts`). Risks: strangers colliding on a digit, slot races (first claimer hosts, second joins), hot keys at scale.

Owner decision 2026-11-17: parked, keep manual codes only for now; pick the broker before building.

## Closed 2026-12-10
Superseded: the broker is our own relay, which now matches strangers through QUEUE_JOIN quick match and a public lobby list (LOBBY_LIST/LOBBY_ROWS, docs/ONLINE-PROTOCOL.md), done in online-quick-match and lobby-01 to lobby-08 (see online-lobby). Digit slots would add collision risk with no gain over those. No leftover.
