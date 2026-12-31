---
status: done
class: bug
priority: low
sim: no
size: S
added: 2026-12-30
---

# A screen reader hears the Bonus Stage clock every second

The visible "Time N s, score N" line is a status region, so it is read out every second, over the target names.

## Outcome

The clock line on screen is no longer a status region. A hidden status line speaks the score after a smash, the pause and
resume, and "10 seconds left" and "5 seconds left". Test: `src/game/app/bonus-stage-spoken.dom.test.ts`.
