---
status: done
added: 2026-12-10
sim: no
---

# Board scene fight caller

Slice D: the caller of `Board.resolveFight`. New `src/game/scenes/board-fight-runner.ts`: `runBoardFight(req)` plays the request's two heroes headless (core `createMatch` and `step`, scripted AI both sides, attacker on team 0, seeded by `matchSeed`, 3000-tick cap) and resolves `attackerWins` (match winner, else more health, a tie holds for the defender). `Board.update` now starts it once per confirmed contest (one fight at a time, `fightRunner` replaceable in tests) and calls `resolveFight` with the result if that contest is still pending. No `src/core` change; Board still not registered and has no menu entry. Tests: `board-fight-runner.test.ts` (unit) and `board-scene.dom.test.ts`.
