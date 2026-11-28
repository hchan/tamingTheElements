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

Shipped: src/game/app/display-name.ts (check, persist, anonymous default, chat-wordlist screen) plus display-name-control.ts for lobby-04 to mount; filter and DOM tests.
