---
status: idea
added: 2026-12-13
priority: medium
---

# Board scene dom tests lack a `game.events` mock

`Board.create` calls `this.game.events.on('blur', ...)`, but the mock scenes in `src/game/scenes/board-scene-announce.dom.test.ts` and `board-scene-pad.dom.test.ts` have no `game`, so 4 tests fail on main with "Cannot read properties of undefined (reading 'events')". Add `game: { events: { on: vi.fn(), off: vi.fn() } }` to their `Object.assign(scene, ...)` (board-scene.dom.test.ts got it in board-destroy-leaks-live-region).
