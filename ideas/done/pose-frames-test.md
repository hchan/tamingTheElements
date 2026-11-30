---
status: done
added: 2026-11-30
---

# pose-frames unit test

`src/game/views/pose-frames.ts` (sheetFrame row priority, backingNow gates) is only exercised indirectly through the full PoseLayer; no test imports it. Add a direct exact-value unit test with fake book, slots and arcade view.
