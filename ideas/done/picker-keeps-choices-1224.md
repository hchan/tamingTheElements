---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# The hero pickers keep your choices

Choices made on the Versus and World Tour pickers are lost when the picker is left before a fight starts (for example to
play a hero's drill), because the picker is built again from the last fought setup. Also: check that the match result card
reaches full strength and stays long enough to read.

## Outcome

The pickers come back as they were left, for as long as the tab lives (`src/ui/screens/kept-pick.ts`, memory only, no save
field). It keeps every select, which heroes the player chose (the rest stay "Suggested") and the Board tick. A full page
reload starts fresh. Tests: `src/game/app/picker-keeps-choices.dom.test.ts` (11 cases; 10 failed before the change).
Browser pictures: `.scratch/shots-after/versus-1-before-drill.png`, `.scratch/shots-after/versus-2-after-drill.png`,
`.scratch/shots-after/tour-1-before-settings.png`, `.scratch/shots-after/tour-2-after-settings.png`.

The match result card never reached full strength: the sim is paused on the match's last tick, so its tick-counted fade
stopped at 0.2 for the whole beat (measured: 0 ms at full, 1300 ms on screen). It now shows at once and the beat before the
results page is 1.6 s (was 1.2 s); measured after: full strength for the 2060 ms it was on screen (software renderer, the
screenshot included). Tests: `src/game/hud/round-result-view.test.ts`, `src/game/scenes/arena-match-end.test.ts`.
Picture: `.scratch/shots-after/match-card.png`.
