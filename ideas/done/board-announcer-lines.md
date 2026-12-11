---
status: done
added: 2026-12-10
sim: no | size: S
priority: low
---

# Archon board, slice D: announcer lines

Announcer-line part of slice D of [archon-board-layer](../brainstorm/archon-board-layer.md), per [docs/design/archon-board.md](../../docs/design/archon-board.md).

Done: `src/game/app/board-lines.ts` (pure `boardLine(event)`: cursor square, piece selected, step move, contest start, turn passed, Nexus hold count, win by wipe, Nexus or round cap; hero names from `BOARD_ROSTER`) and `board-lines.test.ts` (one line per kind, every line ends with a period, no banned word across all heroes and all four bands plus void, deterministic). Nothing reachable by players.

Not built: pushing the lines into `src/game/a11y/announcer.ts` (needs the board screen).
