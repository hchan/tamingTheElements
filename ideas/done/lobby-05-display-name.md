---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Anonymous display name

Goal: pick and persist a display name (localStorage), filtered by the chat wordlist, shown in lobby and chat. Acceptance: DOM test, filter test.

Shipped: src/game/net/ws/display-name.ts validates, normalises and persists (injected storage) an anonymous name, rejecting chat-filter hits, with unit tests; no UI (lobby-04).
