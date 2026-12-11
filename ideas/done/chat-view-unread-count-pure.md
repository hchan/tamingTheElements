---
status: done
sim: no
size: S
added: 2026-12-08
---

# chat-view-unread-count-pure

Lift `unreadLook` and `countLook` out of `createChatView` (src/game/app/online-chat-view.ts) to pure module-scope helpers so the function drops under 90 lines, and pin them with a node test.
