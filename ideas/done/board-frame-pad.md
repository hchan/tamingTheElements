---
status: done
added: 2026-12-10
---

# Board frame pad wiring

Parent: [archon-board-layer](../brainstorm/archon-board-layer.md), slice D. `frameStep` takes optional `pad: { pressed, axes }`: pressed buttons go through `actionFromPad` like keys; axes beyond the 0.5 dead zone feed the same `DirRepeat` as one direction per frame, keys winning over the pad. Tests in `src/game/app/board-frame.test.ts`.
