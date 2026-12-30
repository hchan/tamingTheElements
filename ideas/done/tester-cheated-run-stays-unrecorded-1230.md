---
status: done
added: 2026-12-30
priority: medium
size: medium
sim: no
class: bug
---

# A run that used cheats could still be recorded after tester mode went off

## Goal

Once a run has used cheats it stays unrecorded until it ends, across reload and resume, unless "Keep cheat progress" is on.

## Outcome

A World Tour run carries a `cheated` flag (absent in older saves), set when a fight is decided with cheats having been on in
it; the run then adds no clear and no Bonus Stage medal. Survival runs, Ladder fights and Daily fights watch for cheats from
their start and write nothing. Test: `src/game/app/tester-cheated-runs.dom.test.ts`.
