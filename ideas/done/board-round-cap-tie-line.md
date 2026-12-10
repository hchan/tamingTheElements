---
status: done
added: 2026-12-10
---

# Board round-cap tie line

`BoardLineEvent` in `src/game/app/board-lines.ts` gains `{ kind: 'tie' }`, line "Draw at the round limit, equal health." `finishFight` (`src/game/app/board-fight.ts`) returns it when `endedBy === 'cap' && winner === -1`, before the contest and step branches. Tests in `board-fight.test.ts`: equal health at the cap returns `tie` and the line contains "Draw"; unequal health still returns `win` with endedBy `cap`. With the new branch removed the tie test fails: `expected { kind: 'step', hero: 'lavax', ... } to deeply equal { kind: 'tie' }`.

Follow-up: board-controller.ts `endLine` still returns undefined for a tie; wire it to the `tie` event (another builder owns that file).
