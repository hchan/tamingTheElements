---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A World Tour win could be counted twice by two tabs

## Goal

A second tab retried a win whose write was in flight, read the count before the commit, and had its own write refused.
It marked the entry refused although the count had moved, so its next World Tour visit added the win again.

## Files

- `src/game/app/tour-clears.ts`
- `src/game/app/tour-win-twice-two-tabs-1230.test.ts`

## Outcome

A refused retry that found the count moved leaves the entry's mark as it was. Test:
`src/game/app/tour-win-twice-two-tabs-1230.test.ts` (the double count failed before the fix). No browser run.
