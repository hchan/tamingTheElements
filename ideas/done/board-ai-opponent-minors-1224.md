---
status: done
added: 2026-12-24
priority: low
---

# Board AI opponent: small follow-ups

Found while giving the Board an opponent (board-ai-opponent-1224).

- The announcer drops a line that repeats within 6 s (`src/game/a11y/announcer.ts`). A board move line is only "<hero> moves to <band> square.", so two moves of one hero to the same band in quick succession are read once. Now that the computer answers after 600 ms, check whether board move lines should skip the repeat filter.
- The header comment of `src/core/board/board-ai.ts` still says "Not exported from index.ts yet"; it is exported now.

## Outcome (2026-12-24)

- The missed line was real. `src/game/a11y/announcer-board-repeat.dom.test.ts` drives the real Board (key press, `update`, `board-line`, the scene's handler, the Announcer): one hero moved twice to earth squares within 6 s, the Board emitted the line twice and only one was spoken. The test failed that way before the fix.
- Fix: the Announcer's repeat filter skips Board move lines (`isBoardMoveLine` in `src/game/app/board-lines.ts`). Cursor, reach and selection lines are still filtered (same test file). It matches the words rather than taking a flag, because a flag or constructor option would have needed `Board.ts`, which another builder held.
- The `src/core/board/board-ai.ts` header comment no longer says it is not exported.
