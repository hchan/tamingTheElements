---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# PlayOnce keep must cover the rollback window

PlayOnce forgets ids older than `keep` ticks (default 16); correct only while keep > ROLLBACK_WINDOW (8). Pin it with tests: default drops a correction one rollback window behind; boundary of `keep` is exact.
