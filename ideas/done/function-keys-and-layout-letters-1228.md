---
status: done
added: 2026-12-28
priority: high
size: s
sim: no
class: bug
---
# A rebound key never reloads the page and is named by the letter printed on the keyboard

## Goal

- F1 to F12 are refused as game keys. The fight does not block them, so an attack on F5 reloads the page mid fight.
- Key names follow the player's keyboard layout. Bindings stay physical (`event.code`), but on AZERTY the key printed A is
  announced as Q and on QWERTZ the key printed Z is announced as Y.

## Files

- `src/game/platform/input/bindings.ts` (reserved keys and key labels)
- `src/game/app/main.ts` (starts learning the layout at boot)
- `tests/repo/storage-keys-unique.test.ts` (checks the new storage key)

## Outcome

Done. F1 to F12 joined `RESERVED_CODES` (a saved one is dropped on load; F13 and up stay bindable). The new
`src/game/platform/input/key-layout.ts` learns what each letter and punctuation key prints, from the Chromium layout map
and from unmodified key presses, keeps it under `tte.keyLayout`, and `codeLabel` reads it. Test:
`src/game/app/key-change.dom.test.ts` (4 of its 6 cases failed before the fix).

Not covered: Firefox and Safari show the US name until that key has been pressed once; the fight action bar picks up a
newly learnt name at the next fight; the fixed Player 2 lists, the hero picker text and Ctrl-M still name US positions.
