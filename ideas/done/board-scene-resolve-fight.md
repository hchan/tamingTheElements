---
status: done
added: 2026-12-10
---

# Board scene resolveFight

Slice D: `Board` keeps the `pending` move from the last `board-fight` event. Public `resolveFight(attackerWins)` runs `finishFight` on it (saving to browser storage), emits `board-line` with `boardLine(event)` and clears `pending`; with nothing pending it does nothing. Test in `src/game/scenes/board-scene.dom.test.ts`. No Arena change; the caller that runs the fight and calls it is still open.
