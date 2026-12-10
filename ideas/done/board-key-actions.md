---
status: done
added: 2026-12-10
Sim: no
---

# Board key actions

Pure `src/game/app/board-keys.ts`: `actionFromKey` / `actionFromPad` (Enter/Space confirm, Escape/B cancel, R/Y reach, Backspace/Select concede, pad A confirm) and a `DirRepeat` stepper (one step per press, repeat every 250 ms, release resets) over `dirFromKeys`/`dirFromPad`. Own action union, no board-controller import. Test: `src/game/app/board-keys.test.ts`. Part of slice D of [archon-board-layer](../brainstorm/archon-board-layer.md).
