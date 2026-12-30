---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# An abandoned key or button capture no longer keeps asking for a press

## Goal

Find player-visible faults in Key Bindings and gamepad binding.

## Outcome

Two faults fixed.

- A capture ended by Tab, or a key capture ended by starting or resetting a gamepad one (and the reverse), left "Press the
  new key" or "Press the new gamepad button" on screen while nothing was listening. It now says "Cancelled.".
- A refused modifier, Caps Lock, menu or browser key was named by its code ("ShiftLeft cannot be used"). It is now named
  in words ("Left Shift").

Test, seen failing first (11 of 11): `src/ui/screens/key-bindings-stale-prompt.dom.test.ts`.

No browser run.

## Files

- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/pad-bindings-section.ts`
- `src/game/platform/input/bindings.ts`
- `src/ui/screens/key-bindings-stale-prompt.dom.test.ts`
