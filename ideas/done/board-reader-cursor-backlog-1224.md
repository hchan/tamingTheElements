---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-reader-cursor-backlog-1224

Goal: on the Board, a screen-reader user hears what the opponent did even while moving the cursor quickly. Found by reading `Announcer.say`: the queue holds 3 lines, each Board cursor square is its own key, and going over the cap drops the oldest line, which can be a move, attack or result line. Stale cursor lines are also read after the cursor has moved on.

Files: `src/game/a11y/announcer.ts` and its test.

Test: `src/game/a11y/announcer-board-repeat.dom.test.ts`.

Acceptance: only the newest cursor line waits; cursor lines never push out another line; arena lines queue as before.

## Outcome (2026-12-24)

- Reproduced in `src/game/a11y/announcer-board-repeat.dom.test.ts` against the Announcer with `boardLine` wording (no browser, no screen reader): an opponent move waiting in the queue was pushed out by cursor steps, and after going back to the square just read, the square left behind was still read.
- Also found there: with A read, B read, then A again within 6 s, A was silent, so the last position heard was wrong.
- Fix in the Announcer: a new cursor line replaces the waiting one (before the repeat check), is compared only with the last cursor line read, and sits outside the 3-line cap (so up to 4 lines can wait). An important line still folds the waiting square in and counts it as read. Arena lines queue as before.
- The matcher `isBoardCursorLine` lives in `src/game/a11y/announcer.ts` because `board-lines.ts` was claimed by another builder; the test builds its lines with `boardLine`, so a change of wording fails it. It could move next to `isBoardMoveLine` later.
- Not tried with a real screen reader.
