---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# The card a Survival run ends on has the focus on Daily Challenge

## Goal

After a lost Survival run, Enter (or the pad's A) started the Daily Challenge, another mode that stores the day's best,
instead of a new Survival run.

## Outcome

The card now opens with the focus on Survival, and presses mashed in from the fight are held back. Test:
`src/game/app/survival-whole-run.dom.test.ts`. The Ladder result card was not changed. No browser run.
