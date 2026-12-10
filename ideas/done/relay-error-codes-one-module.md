---
status: done
sim: no
size: S
added: 2026-12-08
---

# Relay error codes in one module

Relay ERROR codes (docs/ONLINE-PROTOCOL.md section 7) are named once in `src/game/net/ws/relay-errors.ts`; lobby-state, chat-rules, chat-channel, online-client, the quick-match model and their tests import them. `CHAT_LOG_MAX` moved to chat-rules.ts. `relay-errors.test.ts` pins every value. Close codes stay in close-failure.ts.
