---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Menus ignore a drifting gamepad stick and the Bonus Stage result waits for a gamepad too

## Goal

Two gamepad gaps.

1. The stick deadzone in Settings applies in fights but not in the menus, so a worn stick moves the menu focus by itself however the player sets it.
2. Mashing a gamepad button as a Bonus Stage ends can answer its result card before the player sees it (the keyboard already waits).

## Files

- `src/ui/pad-nav.ts`
- `src/ui/screens/pick-input.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/platform/input/pad-bindings.ts`
- `src/game/app/tour-bonus.ts`

## Progress

- 2026-12-28: filed.

## Outcome
