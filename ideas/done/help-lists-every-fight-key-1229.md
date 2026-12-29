---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Help names the extra Cleanse key and Escape for Pause

## Goal

Check that Help and the first-fight card show the live key bindings and every key usable in a fight.

## Outcome

Live bindings were already followed. Two keys that work in a fight were missing from the Controls tables:

- The extra Cleanse key (Backslash by default, `slot5`, rebindable in Key Bindings) Cleanses but was not listed. It is now
  named in the Player 1 Cleanse row, and a rebind of it shows there.
- Escape pauses a local fight but Shortcuts named only Shift-P. It now reads "Escape or Shift-P".

Test, seen failing first (3 of 3): `src/ui/screens/help-controls-fight-keys.dom.test.ts`.

Not changed: the first-fight card and the action bar name one key for Cleanse by design (they are not the full list).

No browser run: no screenshot of the longer cells.
