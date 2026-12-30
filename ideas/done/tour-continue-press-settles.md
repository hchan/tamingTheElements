---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A second press after the defeat card Continue starts the next fight

## Goal

A quick second Enter, Space or gamepad A on the defeat card stays on the stage card that follows.

## Files

src/game/app/tour.ts, src/game/app/tour-stage-settle.dom.test.ts

## Outcome

Continue now settles the stage card Fight, as after a win. Test: `src/game/app/tour-stage-settle.dom.test.ts`.
