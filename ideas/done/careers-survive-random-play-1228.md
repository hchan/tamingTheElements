---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Long random careers keep their progress, and a Bonus Stage open in two tabs pays one medal

## Goal

A seeded random walk plays long careers (finished fights in every mode, reloads at any moment, a second tab, export and import, clearing, a new day, a refused database) and checks progress against a small model after each step.

## Acceptance

- Each fault found has a fix and a test that fails without it.
- A short seeded walk is committed and takes under 8 s.

## Files

- `src/game/app/career-walk.dom.test.ts`
- `src/game/app/career-walk-kit.ts`
- `src/game/app/career-model-kit.ts`
- `src/game/app/bonus-stage-store.ts`
- `src/game/app/bonus-stage-view.ts`
- `src/game/app/tour-bonus.ts`
- `src/game/app/tour-bonus-leave.dom.test.ts`
- `tests/repo/no-orphan-game-modules.test.ts`

## Outcome

One fault: the same Bonus Stage open in two tabs paid two medals. The paid stages are now remembered under their own storage key, and the tab that finishes second says the medal was already given. Test: `src/game/app/tour-bonus-leave.dom.test.ts`.

The walk is `src/game/app/career-walk.dom.test.ts` (longer hunts with CAREER_SEEDS, CAREER_STEPS, CAREER_FIRST). 16 seeds of 300 steps passed. Not modelled: a second tab that writes while the first is between its read and its write, a reload inside a database transaction, and the fight itself.
