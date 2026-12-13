---
status: done
added: 2026-12-10
---

# Board frame passes power points to the controller

`frameStep` now forwards `input.points` to `boardInput`, so the power-point announcer line fires from the frame (src/game/app/board-frame.ts; test in board-frame.test.ts).
