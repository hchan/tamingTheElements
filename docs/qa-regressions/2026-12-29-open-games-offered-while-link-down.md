---
date: 2026-12-29
report: "With the connection dropped, the open games list still offered Join and Host and said my game was open"
cause: "The list ignored the client's reconnecting event, so it kept its last connected state (idea [online-lobby-link-down-1229](../../ideas/done/online-lobby-link-down-1229.md))"
test: "`src/game/app/online-lobby-drop.dom.test.ts`"
screenshot: "none"
---

Found by driving the lobby against the fake service (not owner-reported).
