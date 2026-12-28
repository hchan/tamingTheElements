---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A mouse click on Pause no longer takes the first-fight card away

## Goal

Find and fix faults a player would notice that come from two of the menu fixes merged since 2026-12-26 acting together.

## Files

- `src/game/app/first-run-hint.ts`
- `src/game/app/pause-holds-screen.dom.test.ts`
- `ideas/done/menu-fixes-together-1228.md`
- `src/game/scenes/Arena.ts`
- `src/game/hud/assist-indicator.ts`
- `ideas/done/fight-fixes-together-1228.md`

## Outcome

The first-fight card leaves at the first move or tap, and the pause menu now holds it. The mouse press on the Pause button
came before the menu was up, so it counted as a tap: the card faded and was marked seen for good. A press on that button no
longer counts. Test: `src/game/app/pause-holds-screen.dom.test.ts` (the new case failed before the fix). Not checked in a real
browser.

Read with no other fault found: the double-click guard against redrawn controls, Give up, Leave and the dialogs; the held
Enter guard; the Bonus Stage pause and result card; screens left while loading; stacked Tab wraps; the notice banner.
