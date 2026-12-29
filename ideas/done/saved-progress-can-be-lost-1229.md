---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A fight is no longer lost when the save cannot be read at its end

## Goal

Find a real fault a player would see in saved progress and settings: blocked or full storage, a damaged or older save, two tabs,
closing the tab after a win, lost key bindings.

## Files

- `src/game/app/flow-screens.ts`
- `src/game/app/flow-battle.dom.test.ts`
- `docs/qa-regressions/2026-12-29-win-dropped-when-save-read-fails.md`

## Outcome

One fault. When the save could not be read at the end of a fight, the results screen said "Match result lost" and dropped the
win, its XP and any Snag. A failed write was already kept for Retry saving. Now a failed read is treated the same way: the
result is shown, nothing is written over the unread save, and Retry saving adds the fight once the save can be read.
Test: `src/game/app/flow-battle.dom.test.ts` (an error answer and a rejected read; both fail on the old code).

The rest was read, not re-tested: the earlier work in ideas/done covers the other cases listed in the goal, and no other fault
was shown.

Not proven:

- No browser run, and no real browser was made to fail a read at match end; how often that happens is not known.
- Like any unsaved fight, it is held in memory only, so closing the tab before Retry saving succeeds loses it.
- Not changed, not shown to happen: a database connection that a browser drops without saying so would fail every save until a
  reload; a tab closed within the few milliseconds of the match-end write may lose that fight.
