---
date: 2026-12-30
report: "Escape pressed to drop a Japanese or Chinese conversion in the online chat box also closed the chat"
cause: "The dock's key listener did not check for an input method composition on Escape (idea [chat-escape-during-ime-composition-1230](../../ideas/done/chat-escape-during-ime-composition-1230.md))"
test: "`src/game/app/online-chat-view.dom.test.ts`"
screenshot: "none"
---

Found by a new test (not owner-reported).
