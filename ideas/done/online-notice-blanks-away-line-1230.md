---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---
# A service notice does not remove the opponent-away line
## Problem
While the opponent was marked away in a fight, a service trouble notice replaced that line and, six seconds later, left the status line empty with the fight still waiting.
## Outcome
The away line stays up; the notice is not shown while the opponent is away. Test (failed before the fix): `src/game/app/online-bad-timing.dom.test.ts`.
No browser or live-relay run.
