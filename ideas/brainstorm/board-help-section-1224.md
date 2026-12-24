---
status: idea
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-help-section-1224

Goal: Help explains the Board, which is about to be open to every player on Versus. Today Help says nothing about it. Cover moving and reach, what a contest is and what the winner keeps, how heroes heal, power points, and the ways a game ends. Take every number from the board code, not from the design doc.

Files: the Help screen and its content module and tests; not `src/game/scenes/Board.ts` or `src/game/app/board-*`.

Test: a unit or dom test that Help has the Board section and that its numbers come from the board constants; it fails on main.

Acceptance: short, plain copy with no mode words; keyboard reachable like the other Help sections; real-game screenshot.
