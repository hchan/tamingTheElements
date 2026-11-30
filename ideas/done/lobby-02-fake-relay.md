---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Fake lobby relay for tests

Goal: in-memory lobby server double (tools or tests/support) so every lobby slice is testable without the backend. Acceptance: used by lobby-03 and lobby-04 tests.

Shipped: `src/game/net/ws/fake-lobby-relay.ts` (+ test), an in-memory relay with caps flag, list rate limit, ROOM_OPEN/LEAVE rules, 200-room cap and an injected clock.
Shipped: `tests/support/fake-lobby-relay.ts` (in-memory lobby relay with host, join, list, leave, chat, 10 min expiry on an injected clock and the design error ids; limits in one `LOBBY_LIMITS` block), tested by `tests/repo/fake-lobby-relay.test.ts`.
