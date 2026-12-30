---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# The card after a Ladder fight has the focus on Daily Challenge

## Goal

After a Ladder fight, Enter (or the pad's A) started the Daily Challenge instead of the next Ladder fight.

## Outcome

The card now opens with the focus on Ladder, and presses mashed in from the fight are held back. Test:
`src/game/app/challenges-truth-1224.dom.test.ts`. The Daily Challenge and Bonus result cards already focus their own
button. No browser run.
