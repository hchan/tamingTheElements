---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A World Tour with defeats and reloads keeps its place to the ending, and the Challenges card says the best streak once

## Goal

Drive the real tour code with the fight replaced by a chosen result: a won run with losses and retries, reload between
steps, Challenge numbers over several fights, bonus stages, the ending and a second tour. Fix what a player would notice.

## Files

- src/game/app/tour-challenges.ts
- src/game/app/tour-challenges.dom.test.ts
- src/game/app/tour-whole-journey.dom.test.ts
- `src/game/app/tour.ts`
- `src/game/app/tour-save-note.ts`
- `src/game/app/tour-two-tabs.dom.test.ts`
- `src/game/platform/storage/export-import.ts`
- `src/game/platform/storage/export-import.test.ts`
- `ideas/done/two-tabs-and-settings-import-1228.md`

## Progress

- 2026-12-28: filed. Drove a nine-stage run with three defeats and retries, reloading between steps, and a second tour.
  The tour kept its place, numbers and fights. The one fault was on the Challenges card.

## Outcome

After a Survival run that did not beat the best, "Best: N wins" stood both in the Survival line and on the result row.
It now stands on the result row only. Test: `src/game/app/tour-challenges.dom.test.ts` (failed before the fix).
`src/game/app/tour-whole-journey.dom.test.ts` guards the tour with defeats and reloads (it fails if a retry is not saved).
Team size: three heroes is the only one on offer.
