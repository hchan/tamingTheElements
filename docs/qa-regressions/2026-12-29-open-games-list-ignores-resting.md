---
date: 2026-12-29
report: "With the open games list up, a switched-off service showed only 'Open games unavailable' and offered to try again at once"
cause: "The list's event handler dropped the 'resting' event, and its failure path treated a resting failure like any other (idea [online-list-resting-1229](../../ideas/done/online-list-resting-1229.md))"
test: "`src/game/app/online-lobby-resting.dom.test.ts`"
screenshot: "none"
---

Found by probing the Online screen with the fake service (not owner-reported).
