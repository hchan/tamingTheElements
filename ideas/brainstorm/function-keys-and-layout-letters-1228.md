---
status: idea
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
