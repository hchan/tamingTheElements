---
status: done
sim: no
size: S
added: 2026-12-08
---

# One constant for the onlineLive class

`'onlineLive'` is typed 5 times in online-arena.ts, online-quick-view.ts and online-quick.ts. Export `ONLINE_LIVE_CLASS` from online-arena.ts and import it in the other two. online-screen.css and main/22-online-live.css depend on the name.
