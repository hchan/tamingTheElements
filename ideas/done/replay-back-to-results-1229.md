---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Back from "Watch replay" loses the results screen

## Goal

After watching the fight just played, Back and Escape return to its results.

## Files

- `src/ui/keyboard.ts`
- `src/game/app/replay-viewer.dom.test.ts`
- `src/game/app/flow-battle.dom.test.ts`

## Outcome

Real: the viewer opened from the results screen sent Back and Escape to the main menu, so the XP, snag and quote lines of
that fight were gone. The results screen is now a page the viewer returns to.

Test: `src/game/app/replay-viewer.dom.test.ts`.

Showing the results again after the replay draws the same fight and saves nothing a second time
(`src/game/app/flow-battle.dom.test.ts`).

Not checked: no browser run.
