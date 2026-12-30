---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Help names the picker's undo keys as the keyboard prints them

## Goal

Check that Help tells the player the keys their own keyboard shows.

## Outcome

"Choosing your heroes" always said "Q on the keyboard (Player 2: O)". The picker reads physical keys, so on AZERTY the key
is printed A, as the Versus picker hint already says. The Help step is now named by the learnt layout.

Test, seen failing first: `src/ui/screens/help-picker-layout.dom.test.ts`.

No browser run.
