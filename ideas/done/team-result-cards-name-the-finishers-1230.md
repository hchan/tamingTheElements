---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# After a team fight the result cards show who finished it

## Goal

In 2v2 and 3v3 Versus, the result cards, victory and knock-out art, montage and P1/P2 mirror labels must show the hero
that each side ended on. They showed the hero picked first, even when that hero was knocked out long before the end.

## Outcome

Fixed outside the sim: each side's last hero in play is tracked frame by frame (`src/game/app/finishers.ts`).
Test seen failing on the old code: `src/game/app/arcade-results-team-cards.dom.test.ts`. No browser run.
