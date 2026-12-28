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

- `src/game/platform/input/bindings.ts` (reserved keys, key labels and the name of the spare Cleanse key)
- `src/game/platform/input/key-layout.ts` (learns and guesses what each key prints)
- `src/game/app/main.ts` (starts learning the layout at boot)
- `src/ui/screens/help-controls.ts` (Player 2 keys and shortcuts)
- `src/ui/screens/key-bindings.ts` (fixed keys and the preset note)
- `src/ui/screens/settings-sections.ts` (mute shortcut)
- `src/ui/screens/arcade-versus.ts` (Player 2 keys and picker keys)
- `src/ui/screens/help-board.ts` (cursor keys)
- `src/ui/screens/hero-info.ts` (Player 2 keys)
- `docs/ACCESSIBILITY.md` (describes reserved and named keys)
- `src/game/app/key-change.dom.test.ts` (the test)
- `src/game/app/help-controls-truth.test.ts` (comment)
- `src/ui/screens/key-bindings.dom.test.ts` (new row name)
- `tests/repo/storage-keys-unique.test.ts` (checks the new storage key)

## Outcome

Done. F1 to F12 joined `RESERVED_CODES` (a saved one is dropped on load; F13 and up stay bindable). The new
`src/game/platform/input/key-layout.ts` learns what each letter and punctuation key prints, from the Chromium layout map
and from unmodified key presses, keeps it under `tte.keyLayout`, and `codeLabel` reads it. Test:
`src/game/app/key-change.dom.test.ts` (4 of its first 6 cases failed before the fix).

Follow-up in the same branch (4 more cases, all failing first): the "Tag 3" row is now "Cleanse (extra key)", which is
what it does in every menu fight (same stored id); Player 2's keys, the hero picker, Board help and Ctrl-M are named by
the player's layout; a half-learnt layout guesses the swapped letter; Caps Lock presses no longer teach punctuation.

Not covered: Firefox and Safari show a US name until the key, or its swapped partner, has been pressed; AZERTY's M key can
share a name with the key that prints M until it is pressed; the fight action bar picks up a newly learnt name at the next
fight; the fighting-game layout button and its status line still name US positions.
