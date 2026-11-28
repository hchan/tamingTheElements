---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby protocol messages (client side, pure)

Goal: pure TypeScript types and encode/decode for lobby messages (list, host, join, leave, presence) in src/game/net/ws/, with tests. No server needed. Acceptance: round-trip tests; docs/ONLINE-PROTOCOL.md section added.

Shipped: src/game/net/ws/lobby-protocol.ts (+ test) encodes/decodes 0x24-0x27 and the caps bit; docs/ONLINE-PROTOCOL.md 4b.
