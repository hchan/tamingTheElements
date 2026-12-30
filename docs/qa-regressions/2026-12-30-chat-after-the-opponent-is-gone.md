---
date: 2026-12-30
report: "A chat line half typed to one opponent was still in the box in the match with the next one, and the box stayed open under \"Your opponent left.\""
cause: "A new match cleared the log but not the input, and the result card's rematch notice never told the chat (idea [online-chat-after-match-1230](../../ideas/done/online-chat-after-match-1230.md))"
test: "`src/game/app/online-chat-after-match.dom.test.ts`"
screenshot: "none"
---

Found by testing online play on the mock service (not owner-reported).
