---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# Online, a hit a rollback gave to another hero showed nothing

When a correction moved a hit (or a parry) to another hero under the same event id (a tag or a trade), `PlayOnce` passed
it on but `EventDeduper` dropped it: no flash, number or parry word on the hero it landed on.

## Outcome

The deduper also compares who the event happened to. View only, `src/core` untouched. Test:
`src/game/fx/late-events.test.ts` (failed before the fix).
