---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The first-fight help card gets out of a gamepad player's way

## Goal

A picture at 640x360 showed the "First blood" card covering much of the arena in a live fight. Check the card and tips for
real faults: the fight running under it, keyboard and gamepad dismissal, key names, repeats and stacking.

## Outcome

One fault, fixed: a gamepad button or stick push did not send the card away, though a key or click did. It now does, except
the pause button, presses on the pause screen and what was already held. Test `src/game/app/first-run-hint-pad.dom.test.ts`
(its four press cases failed before the fix).

Left as they are:

- The fight runs under the card by design: clicks pass through it and it leaves by itself (2.5 s, a move, or the round
  settling). Its size and place were measured in `tips-card-large-windows-1228` and `first-fight-card-tall-window-1227`,
  which records that a small picture leaves most of the arena covered while it shows.
- Key names are read from the live bindings and pad names from the bound buttons when the card is built.
- Got it and a fade both remember the card as seen; a card dropped before it could show comes back next fight.
- One card per fight; the two-player key list has its own place (`versus-keys-list-1228`).

Not checked: no browser run, so no new screenshot and no real gamepad.
