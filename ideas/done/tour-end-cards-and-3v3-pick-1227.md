---
status: done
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
- `src/game/app/arcade-3v3-stack-fit.dom.test.ts`
- `tests/repo/result-and-tour-cards-css.test.ts`
- `tests/repo/ui-class-css-rule.test.ts`

## Test

DOM and CSS guard tests that pin the panel and main button on each card, and the compact three-row stack.

## Acceptance

Every World Tour card without a look of its own sits on a panel with one main button, and at 1280x720 the three 3v3 pick cards and
the Fight button are visible without scrolling.

## Outcome

The game-over, Challenges and Bonus Stage result cards sit on the same element-textured panel as the defeat card, each with one main
button (Challenges with no lead hero uses the void tile and makes Back the main one). The game-over panel is a box inside its page,
so the page keeps its lose art. The Challenges card was 12-15 px too tall on the panel at 1280x720, so at laptop heights it starts
at the top and its short buttons share a row with Main Menu.

At 1280x720 a three-row Versus stack now drops the ability chips and closes its spacing, so the third pick ends at 474 px against a
scroll region that reaches 635 px (before: 770 px; two players: 423 px, before 726 px). The hero panel still lists abilities.
Windows taller than 820 px are unchanged.

Tests (unit and DOM, no new e2e spec): `src/game/app/tour-card-panel.dom.test.ts`, `src/game/app/arcade-3v3-stack-fit.dom.test.ts`,
`tests/repo/result-and-tour-cards-css.test.ts`.

Pictures: `.scratch/remote-e2e/20261227-220310-short-b5c39f/fetch/.scratch/shots/tec/after-gameover-rm.png` and `.scratch/remote-e2e/20261227-220310-short-b5c39f/fetch/.scratch/shots/tec/after-pick3-ai-720.png` (before and other variants beside them).
