---
status: idea
added: 2026-12-27
priority: medium
size: S
sim: no
class: visual
---
# Put the last bare World Tour cards on a panel and keep all three 3v3 picks on screen

## Problem

World Tour's game-over card is still plain text on the page (so are the Challenges and Bonus Stage result cards), while the defeat
and resume cards now sit on a dark element-textured panel. At 1280x720 the third hero's card of a 3v3 Versus pick is below the
fold, so a player has to scroll to see who they picked.

## Files

- `src/ui/screens/tour.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/tour-challenges.ts`
- `src/ui/styles/tour-pick.css`
- `src/ui/styles/picker-compact.css`
- `src/game/app/tour-card-panel.dom.test.ts`
- `src/ui/screens/arcade-3v3-stack-fit.dom.test.ts`
- `tests/repo/result-and-tour-cards-css.test.ts`

## Test

DOM and CSS guard tests that pin the panel and main button on each card, and the compact three-row stack.

## Acceptance

Every World Tour card without a look of its own sits on a panel with one main button, and at 1280x720 the three 3v3 pick cards and
the Fight button are visible without scrolling.
