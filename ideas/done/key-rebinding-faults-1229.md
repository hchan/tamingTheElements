---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# A browser shortcut pressed while choosing a key is not taken as the new key

## Goal

Find player-visible faults in Key Bindings and gamepad binding.

## Outcome

One fault fixed. While a capture was open, Ctrl+R, Cmd+L or Alt+Left bound the bare key (or cleared an alternate key on
Backspace) and blocked the shortcut; a gamepad capture blocked it too. Both captures now leave a Ctrl, Command or Alt
chord to the browser and stay open, as fights and menus already did. A modifier pressed alone is still refused in words.
Test, seen failing first (9 of 10 cases): `src/ui/screens/key-bindings-chord-capture.dom.test.ts`.

No browser run: what each browser does with the shortcut itself is unchecked.

Not changed: reserved keys, layouts, conflicts, last-key steals, reset, local two-player key sharing and live names after
a rebind have earlier ideas and tests in this folder.

## Files

- `src/game/platform/input/bindings.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/pad-bindings-section.ts`
- `src/ui/screens/key-bindings-chord-capture.dom.test.ts`
