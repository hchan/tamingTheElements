---
status: done
priority: low
added: 2026-12-08
---

# Pin ONLINE-PROTOCOL.md chat limits to the constants

docs/ONLINE-PROTOCOL.md quotes 1-120, 124 bytes, 100 lines and the 101st line. tests/repo/online-protocol-chat-doc.test.ts builds those strings from CHAT_MAX_BYTES, CHAT_FRAME_MAX and CHAT_MAX_PER_SENDER and asserts CHAT_FRAME_MAX === 4 + CHAT_MAX_BYTES.
