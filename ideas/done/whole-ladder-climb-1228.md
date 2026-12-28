---
status: done
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---

# A whole Ladder climb keeps each season's rung, and a result the browser will not keep says so

## Goal

Win every rung, lose on each rung, draw, give up, leave mid-fight, reload, climb again, change hero, refuse the save and move the computer clock, with real app code, and fix what breaks.

## Outcome

Three faults fixed.

- A Ladder rung the browser would not keep was reported as climbed with no warning. The note now adds "Not saved: this browser blocks storage.", as Daily Challenge and Survival do.
- A better Daily Challenge result that the browser refused was followed by "Your best today is still the one above." It now says it was not saved.
- A Ladder fight fought with the computer clock in another season replaced this season's record, so the rung was back to 1 once the clock was right. The record now keeps the last four seasons. A new season still starts at rung 1.

The rest of the climb held: all 20 rungs won, a loss on each of the 20, a draw, Give up, leaving mid-fight, reloads, a second climb at the top and a change of lead hero.

Tests: `src/game/app/ladder-whole-climb-1228.dom.test.ts` and `src/game/platform/climb-record.test.ts`. Six of them fail without the fix.

## Files

- `src/game/app/daily-best-line.ts`
- `src/game/app/ladder-whole-climb-1228.dom.test.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/tour.ts`
- `src/game/platform/climb-record.test.ts`
- `src/game/platform/climb-record.ts`
- `src/game/platform/daily-challenge-record.ts`
