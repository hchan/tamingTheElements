---
status: done
sim: no
size: S
added: 2026-12-08
---

# Chat view reads CHAT_MAX_BYTES from chat-rules

`src/game/app/online-chat-view.ts` declares a second copy of `CHAT_MAX_BYTES = 120`. Re-export it from `src/game/net/ws/chat-rules.ts` instead, so the wire limit lives in one place.
