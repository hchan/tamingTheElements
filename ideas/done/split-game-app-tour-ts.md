---
status: done
added: 2026-11-30
sim: no
size: S
---

# Split src/game/app/tour.ts

Goal: `src/game/app/tour.ts` is 459 lines. Move the pure card/view builders (stageCard, splashView, victoryCard, overCard, lostCard, resumeCard, bonusResultCard, pickCard) into `src/game/app/tour-cards.ts`; behaviour unchanged.

Files: `src/game/app/tour.ts`, `src/game/app/tour-cards.ts` (new).

Acceptance: typecheck, eslint of changed files, depcruise and existing tour*.test.ts / tour*.dom.test.ts green.
