---
date: 2026-12-29
report: "Leaving the site during an Online search, hero pick or fight and pressing Back could show the old screen with a closed connection"
cause: "`pagehide` closes the sockets but nothing handled `pageshow` for a page kept in the browser cache (idea [online-back-from-cache-1229](../../ideas/done/online-back-from-cache-1229.md))"
test: "`src/game/app/online-back-restore.dom.test.ts`"
screenshot: "none"
---

Found by probing with the two-player test harness (not owner-reported).
