# board-paper --power-points flag

status: done
added: 2026-12-10

`tools/sim/board-paper.ts` takes `--power-points` (default off; no-flag output is byte-identical, checked on seeds 1-200). When on, each game calls `enablePowerPoints(st, powerPointsFor(gameSeed))` and the run prints one extra line with the mean power points held per side at game end.

Measurement (`tsx tools/sim/board-paper.ts 200 --power-points`, greedy AI, seeds 1-200): held at game end, first mover 0.21, second 0.15 per game. Rounds mean 20.2 (23.1 without), so the perks do change play.
