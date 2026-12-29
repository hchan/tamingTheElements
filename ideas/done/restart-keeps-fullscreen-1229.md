---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Restart in full screen keeps the fight in full screen

## Goal

Restart from the pause menu, and a second player joining a running fight, replace the game. Phaser destroys the old one a
frame later, and its teardown left full screen although the new fight was already there.

## Outcome

A teardown leaves full screen only when no newer game and no next `#battle` page exists (`src/game/boot/presentation.ts`); leaving the fight still does. Test:
`src/game/boot/presentation.dom.test.ts` (failed before the fix). A temporary browser spec on the PC (headless Chromium,
deleted afterwards) lost full screen on Restart with the old code, once even with a newer-game
check alone (the old game can go before the new one is created).

Not changed: full screen still ends at the result screen, so Rematch starts windowed (by design: menus have no button).
