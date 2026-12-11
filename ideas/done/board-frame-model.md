---
status: done
added: 2026-12-10
---

# Board frame model

`src/game/app/board-frame.ts`: `{ run, cursor, repeat }` model and `frameStep(model, { held, pressed, nowMs, width, height, points? })` returning `{ items, line?, fight?, pending? }`. Held direction keys go through `DirRepeat.updateKeys`; pressed `confirm`/`cancel` map to controller actions (`reach` and `concede` do nothing yet); lines join with a space; items come from `boardDrawList(layoutBoard(...))`. No Phaser, no DOM, no pad variant yet. Test: `src/game/app/board-frame.test.ts`. With DirRepeat bypassed the repeat test fails with `expected [ 1, 1, 1 ] to deeply equal [ 1, +0, 1 ]`.
