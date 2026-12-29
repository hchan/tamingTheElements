---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# Board loading in a browser, and a mute that Settings shows

Muting with Ctrl-M in a fight is remembered, but Settings still showed both volume sliders at their level, with only the small
line under them about the key. A player who had muted once could drag the sliders and hear nothing, and had to start a fight
to get the sound back.

## Files
- `src/ui/screens/settings-sections.ts`
- `src/ui/screens/settings-truth.dom.test.ts`
- `src/game/platform/mute-choice.ts`
- `src/game/audio/arena-audio.ts`
- `src/game/audio/sfx.ts`

## Outcome
While sound is muted, the Audio section says so above the sliders and offers an "Unmute sound" button. The line is also the
sliders' description, the button works by keyboard and controller, and pressing it writes the saved choice, says "Sound is on."
and puts the focus on the first slider. Test: `src/ui/screens/settings-truth.dom.test.ts` ("says plainly beside the sliders
that sound is muted, ...").

The Board's loading screen was checked in a browser and needed no change. Its Back link and Escape, like the fight loading
screen's, go to the main menu (the link says "Back to menu"), with the focus on the first entry. A controller leaves with B;
the Select button does nothing there, as on every menu.
