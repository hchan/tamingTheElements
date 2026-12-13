---
status: done
added: 2026-12-13
priority: low
---

# Tour save parser accepts duplicate or boss heroes in the roster

`parseRun` in `src/game/app/tour-model.ts` (lines 141-143) matches roster ids against all of `CHARACTERS`, so `'eternal-void'` (the boss) passes, and repeated ids are not rejected. `buildTour` (lines 64-66) then can field the same hero twice or the boss as a partner. Needs a hand-edited or corrupted save; unconfirmed by running, from code reading.

## Brief
- files: `src/game/app/tour-model.ts`, `src/game/app/tour-model.test.ts`
- goal: require every roster id in `ARCADE_RACES` (or `arcadeRacesFor` if flag-gated heroes must load) and `new Set(roster).size === roster.length`.
- test: near test line 120, `parseRun(serializeRun({...run, roster:[...ARCADE_RACES, ARCADE_RACES[0]]}))` is undefined, and a roster with `'eternal-void'` is undefined. Confirm both fail before the fix.
- acceptance: new checks pass, existing v1 and v2 saves still load.
- sim: no. size: S.

## Result
Confirmed by test (repeated hero and `eternal-void` roster both loaded before the fix). `parseRun` now requires roster ids in `ARCADE_RACES` and no repeats. Fix: `src/game/app/tour-model.ts`; test: `src/game/app/tour-model.test.ts` ("rejects a roster with a repeated hero or the Void boss").
