---
status: idea
priority: medium
added: 2026-12-24
sim: no
size: M
blocked-by: board-ai-opponent-1224
---

# board-fight-playable-1224

Goal: Let the player fight board contests. runBoardFight plays a headless AI against AI match with DEFAULT_SIM_FLAGS, although the menu copy says each clash is a fight. Launch the Arena with the two heroes, the band's stage and the same match rules as Versus, the human on side 0, then return to the board with winner and health for resolveFight. Keep the headless runner as an injectable test runner. Setup data only, no sim edits.

Files: src/game/scenes/Board.ts, src/game/scenes/board-fight-runner.ts, src/game/app/board-open.ts, src/game/scenes/launch.ts, src/game/scenes/board-fight-runner.test.ts, src/game/scenes/board-scene.dom.test.ts, tests/e2e/board-move-to-fight.spec.ts

Test: A setup test (Versus rules, stage from the band, human on side 0 when attacking and when defending) and a scene test that the Arena end result reaches resolveFight; both fail on main.

Acceptance: One move, fight, result card, board round trip in a real browser with a screenshot; Esc during the fight leaves no stray scene or audio.
