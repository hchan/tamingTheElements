---
status: done
added: 2026-12-31
priority: medium
size: small
sim: no
class: bug
---

# A save with a damaged chapter no longer costs hero experience

## Goal

Repairing a damaged chapter put it at 0 while keeping the heroes. A fight then ran under the chapter 1 limit, so a win cut a
hero with 60 experience down to 5, and the Objectives screen never offered the next chapter.

## Files

- `src/game/platform/storage/repair-save.ts`
- `src/game/app/repair-chapter.test.ts`
- `src/game/platform/storage/repair-save.test.ts`
- `docs/QA-REGRESSIONS.md`
- `docs/qa-regressions/2026-12-31-damaged-chapter-cuts-hero-experience.md`

## Outcome

A damaged chapter is now put back to the first chapter whose experience limit holds every kept hero (the last chapter for a
completed game, 0 only when no hero is left). The real chapter cannot be known, so a player may have a chapter to play again,
but keeps all experience.

Test: `src/game/app/repair-chapter.test.ts`.

A save already repaired to chapter 0 by the old code is not changed: it reads as a good save.
