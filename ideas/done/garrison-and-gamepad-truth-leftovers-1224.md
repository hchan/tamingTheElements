---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---
# Garrison and gamepad truth leftovers: Steal Health text, met chapter 1 objective, gamepad Y note, Sindarosa knockout picture

Four small findings left by earlier checks. Steal Health's text omits the healer's multiplier; the met chapter 1 objective asks
for "0 level(s)"; in the old one-hero Garrison match gamepad Y snags while Settings says Trap; a knocked-out Sindarosa keeps the
plain card. UI and render layer only, no `src/core` change.

## Outcome

All four findings were real and are fixed. No `src/core` or `src/game/fx` change.

- **Steal Health:** the character screen says "Will heal you for N times the damage done" when the hero's heal multiplier is not 1. Help and the Wiki are unchanged. Test: `src/ui/screens/character-details.test.ts`.
- **Chapter 1 objective:** once met it reads "This elemental has reached level 5 - objective complete"; "1 level" and "1 more character" are singular. The core keeps the legacy strings. Test: `src/ui/screens/objectives.test.ts`.
- **Gamepad Y and RB:** the Settings rows stay Trap and Dash, with a note under each for what the button does in a Garrison fight (Snag, Tag 2). Test: `src/ui/screens/pad-bindings-section.dom.test.ts`.
- **Knockout picture:** the KO still gate only knew the appended heroes, so Sindarosa, Curomo, Pax and Treenoc needed `?ff=roster24`. The results view now applies their approved still directly. Test: `src/game/app/arcade-results-view.dom.test.ts`.

**Left open:** the victory still has the same gate in `src/game/fx/victory-still.ts`, so by the code Curomo, Ishimi, Sindarosa, Morblass and Wispera get no victory still without the flag. That file was out of scope here.

Screenshots (PC, throwaway spec, a snapshot of the uncommitted tree): `.scratch/shots/character-steal-health.png`, `.scratch/shots/objectives-met.png`, `.scratch/shots/gamepad-buttons.png`, `.scratch/shots/results-sindarosa-knocked-out.png`. Not tried with a real gamepad.
