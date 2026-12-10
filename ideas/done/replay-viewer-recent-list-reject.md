---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Replay viewer: handle a rejected recent-list load

`deps.replays?.list()` in replay-viewer.ts has no rejection handler; it rejects when IndexedDB cannot open. Add `() => undefined` as training.ts does, so the viewer just shows no recent list.
