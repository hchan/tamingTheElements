---
status: done
added: 2026-12-28
priority: low
sim: no
class: bug
---

# Four small faults a review left unproven

## Goal

Test each finding and fix the real ones: an Online press losing its aim on a paced-out update, two presses in one wait sharing one aim, a localStorage copy taken over the backups when the live save record is gone, and no spoken line for the late super that hits every enemy.

## Acceptance

- Each real fault has a fix and a test that fails without it.
- `src/core`, goldens and baselines are untouched.

## Files

- `src/game/input/press-queue.ts`
- `src/game/scenes/arena-online-step.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/a11y/announcer.ts`

## Outcome

All four were real.

- Online, a press keeps the direction it was made with, and presses aimed differently go in separate commands. After a long wait a third aim shares the second's command, so that no press is put far back. Test: `src/game/app/online-press-stall.test.ts` (the limit is covered by `src/game/app/online-random-play.test.ts`).
- With no live save record, the newest backup wins over a localStorage copy that is older, unreadable or begun from nothing. A copy as new or newer, or from a newer version of the game, is used as before. The record can only be missing with backups present after outside damage to the database. Test: `src/game/platform/storage/idb-recovery.test.ts`.
- The late super that hits every enemy has a spoken line. Test: `src/game/a11y/announcer-gaps.test.ts`.

Not checked: a real online match, a browser run and a screen reader.
