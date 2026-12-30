---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# A Training drill gives the Dummy back
## Problem
A drill forces the Dummy (for example Counter) and turns the ghost off. Cycling the drills back to off, or leaving Training,
kept the forced values.
## Outcome
Both go back to what the player had chosen before the drills came on. A Dummy or ghost picked by hand during a drill wins (a
ghost picked by hand leaves the earlier Dummy under it). Test (failed before the fix): `src/game/app/training-drill-restore.dom.test.ts`.
No browser run.
