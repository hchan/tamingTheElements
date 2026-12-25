---
status: done
added: 2026-12-24
priority: medium
class: bug
sim: no
---
# Garrison and gamepad truth leftovers: Steal Health text, met chapter 1 objective, gamepad Y note, Sindarosa knockout picture

Four small findings left by earlier checks. Steal Health's text omits the healer's multiplier; the met chapter 1 objective asks
for "0 level(s)"; in the old one-hero Garrison match gamepad Y snags while Settings says Trap; a knocked-out Sindarosa keeps the
plain card. UI and render layer only, no `src/core` change.

## Outcome

All four findings were real and are fixed, plus two found while checking them. No `src/core` change; the only `src/game/fx` change is one `export` in `victory-still.ts`.

- **Steal Health:** the character screen says "Will heal you for N times the damage done" when the hero's heal multiplier is not 1. Help and the Wiki are unchanged. Test: `src/ui/screens/character-details.test.ts`.
- **Chapter 1 objective:** once met, and past level 5 where the core's count goes negative, it reads "This elemental has reached level 5 - objective complete"; "1 level" and "1 more character" are singular. The core keeps the legacy strings. Past level 5 no "Begin next chapter" is offered: the core's legacy rule advances at exactly level 5. Test: `src/ui/screens/objectives.test.ts`.
- **Gamepad Y and RB:** the Settings rows stay Trap and Dash, with a note under each for what the button does in a Garrison fight (Snag, Tag 2). Test: `src/ui/screens/pad-bindings-section.dom.test.ts`.
- **Knockout picture:** the KO still gate only knew the appended heroes, so Sindarosa, Curomo, Pax and Treenoc needed `?ff=roster24`. The results view now applies their approved still directly. Test: `src/game/app/arcade-results-view.dom.test.ts`.

- **Victory picture:** the same gate hid the approved victory stills of Curomo, Ishimi, Sindarosa, Morblass and Wispera; the results view applies them directly. Test: `src/game/app/arcade-results-view.dom.test.ts`.
- **Begin next chapter button:** it only had the `clickable` class, which turns the text white on the browser's light button. It now also has `menuButton`. Test: `src/ui/screens/objectives.dom.test.ts`.

Screenshots (PC, throwaway spec, a snapshot of the uncommitted tree): `.scratch/shots/character-steal-health.png`, `.scratch/shots/objectives-met.png`, `.scratch/shots/gamepad-buttons.png`, `.scratch/shots/results-sindarosa-knocked-out.png`, and after review `.scratch/shots/objectives-button.png`, `.scratch/shots/objectives-past-level-5.png`, `.scratch/shots/results-original-wins.png`. Not tried with a real gamepad.
