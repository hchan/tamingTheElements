---
status: done
added: 2026-12-10
---

# Board pad poll adapter

priority: low. Parent: [board-layer-gamepad-polling-caller](board-layer-gamepad-polling-caller.md). Pure `padFrameInput(pad, prevDown)` in `src/game/app/board-pad-poll.ts`: edge-detected pressed buttons, axes 0 and 1 as [ax, ay], null or disconnected pad gives no pad. Tests in `board-pad-poll.test.ts`.
