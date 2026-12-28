---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# World Tour bonus stages and story screens cannot be lost or left stuck

## Goal

Drive the real tour, bonus stage and story modules in unit tests the way a player might: leave between the knockout and the result
on win 3 or 6 (seen: this skips the bonus stage), reload during a bonus stage, leave it by Escape or Back, press Continue twice,
switch tabs while it runs, and let a picture fail to load. Fix what a player would notice. A clean result is valid.

## Files

- `src/game/app/bonus-stage-model.ts`
- `src/game/app/bonus-stage-store.ts`
- `src/game/app/bonus-stage-view.ts`
- `src/game/app/bonus-stage-view.dom.test.ts`
- `src/game/app/tour.ts`

## Progress

- OPEN slice: the hunt and its fixes.
