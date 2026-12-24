---
status: idea
added: 2026-12-24
priority: low
---

# Board AI opponent: small follow-ups

Found while giving the Board an opponent (board-ai-opponent-1224).

- The announcer drops a line that repeats within 6 s (`src/game/a11y/announcer.ts`). A board move line is only "<hero> moves to <band> square.", so two moves of one hero to the same band in quick succession are read once. Now that the computer answers after 600 ms, check whether board move lines should skip the repeat filter.
- The header comment of `src/core/board/board-ai.ts` still says "Not exported from index.ts yet"; it is exported now.
