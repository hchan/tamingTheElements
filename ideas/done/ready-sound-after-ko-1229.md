---
status: done
added: 2026-12-29
priority: low
class: bug
---
# "Ready" chime after the K.O.

## Problem
An ability or element "ready again" chime could play during the K.O. or round result, although every cooldown is cleared before the next round.

## Outcome
No ready chime once the round is over (K.O., time over, round end, match over). Test (failed before the fix, passes after): `src/game/scenes/ready-after-ko.dom.test.ts`. No browser run and not listened to.
