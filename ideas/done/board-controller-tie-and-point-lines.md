---
status: done
added: 2026-12-10
---

# Board controller tie and power point lines

`boardInput` (`src/game/app/board-controller.ts`) now (1) returns the `tie` line ("Draw at the round limit, equal health.") from `endLine` when `endedBy === 'cap' && winner === -1`, and (2) takes optional local `points?: readonly BoardPoint[]` on `BoardInput`; after a plain step onto a power point it emits the `power-point` line. Order: step, power-point, nexus-hold, end. No `points` leaves the output unchanged. Tests in `src/game/app/board-controller.test.ts`; each branch reverted fails its test (for example `expected 'Sindarosa moves to earth square.' to contain 'Draw'`).
