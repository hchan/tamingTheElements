---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# Play again does not search while the service is resting
## Problem
A resting notice arrived during a fight and the opponent then left before the knockout. The end screen offered Play again, which showed the search screen and sent a new join before the rest was over.
## Outcome
Play again now shows the resting screen and sends nothing while the stored rest lasts. Test (failed before the fix): `src/game/app/online-bad-timing.dom.test.ts`.
No browser or live-relay run.
