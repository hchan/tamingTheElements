---
status: done
added: 2026-12-27
priority: high
class: visual
sim: no
size: M
---
# The loser outshines the winner, and two World Tour cards are hard to read

## Problem

A rehearsal of a first evening's play at 1280x720 found two screens that look wrong. On the Versus result screen after a knockout the
winner is a face of about 72 px while the loser's knockout portrait is up to 220 px. The World Tour defeat card and resume card are
plain left-aligned text laid straight over the hero art.

## Files

- `src/ui/screens/arcade-versus-results.ts`
- `src/ui/screens/hero-panel.ts`
- `src/ui/styles/match-end.css`
- `src/game/fx/ko-collapse.ts`
- `src/ui/screens/tour.ts`
- `src/game/app/tour-cards.ts`
- `src/ui/styles/tour-pick.css`
- `src/ui/screens/result-winner-size.dom.test.ts`
- `src/game/app/tour-card-panel.dom.test.ts`
- `tests/repo/result-and-tour-cards-css.test.ts`

## Test

DOM and CSS guard tests that pin winner and loser roles, the size relation between them, and the panel and main button on both cards.

## Acceptance

The winner is clearly the larger figure for a win and a loss, a draw shows two equals, everything fits 1280x720 without scrolling,
and both tour cards sit on a panel like the stage card with Continue or Resume the most prominent button.

## Outcome

The result screen marks who won (`data-result`) and sizes each figure from it: the winner uses the painted 400 px portrait, the loser is less than half that, and a draw shows two equals. The defeat and resume cards sit on a panel textured with the stage element, with one large main button.

Tests (unit and DOM, no new e2e spec): `src/ui/screens/result-winner-size.dom.test.ts`, `src/game/app/tour-card-panel.dom.test.ts`, `tests/repo/result-and-tour-cards-css.test.ts`.

Pictures: `.scratch/remote-e2e/20261227-194734-short-c89cc1/fetch/.scratch/shots/rds/win-720.png` (and the other variants beside it).
