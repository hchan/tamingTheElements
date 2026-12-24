---
status: idea
priority: medium
added: 2026-12-24
sim: no
size: M
blocked-by: board-fight-playable-1224
---

# board-look-hero-tokens-1224

Goal: make the Board look like the rest of the game before players can open it. Today (real-game shot, board-ai-opponent-1224) pieces are plain discs with three-letter codes such as CYC, squares are flat colour bands, and the status line is small monospace text in the corner. Draw each piece as its hero's installed portrait in a side-coloured ring, put the installed element art or a texture on the squares, and set the status and power-point lines in the game's own font at a readable size. Installed art only, no new assets.

Files: src/game/scenes/board-paint.ts, src/game/scenes/Board.ts, src/game/app/board-draw.ts, src/game/app/board-piece-label.ts, tests/e2e/board-move-to-fight.spec.ts

Test: a board-draw or board-piece-label unit test expects a portrait key for every roster hero and a text label only as the missing-art fallback; it fails on main.

Acceptance: both sides can be told apart without relying on colour, the element of each square is still readable, all 24 heroes have a token, real-game screenshot passes the art-director agent.
