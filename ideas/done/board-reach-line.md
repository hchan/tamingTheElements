---
status: done
added: 2026-12-10
---

# Board reach announcer line

`BoardLineEvent` gains `{ kind: 'reach', hero, squares, contests }` in `board-lines.ts` ("Fiara can reach 6 squares, 2 with a fight."; no fight part at 0 contests; "1 square"; "Fiara has nowhere to go." at 0). `frameStep` sets `line` to it when R turns the preview on with the cursor on a piece. Tests: `board-lines.test.ts`, `board-frame.test.ts`.
