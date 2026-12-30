---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# The hazard strike can crash twice online

`PlayOnce` held a moved `hazardWarn` to one sounding but not `hazardStrike`, so a rollback that moved a strike to another
tick played the crash again. Seen in a two-peer lockstep run over the fake transport (seed 227, style default): the strike
was heard on tick 3187, taken back, and came back on tick 3193.

## Outcome

`hazardStrike` is now a one-off. `src/game/net/play-once.test.ts` fails without it. On seed 227 the cue count for
`stinger:hazardStrike` went from one played twice to none (measured with a temporary probe, not kept).
