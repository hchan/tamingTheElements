---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# online chat: destroy() unbinding the document key is asserted

The dom test only checked #chatDock was removed. Added a test that the chat-open key (T) is prevented before destroy and not after, so removing `unbindKeys()` from destroy() fails it.
