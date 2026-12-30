---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# A gamepad could not reach the hero picker's Details or assist chips

LB and RB counted the whole picker as one stop, and the pad's cursor moves only on the hero grid, so the hero panel's
"Details" (abilities, lesson) and the partner assist chips could not be focused. A file chooser pressed by pad (Import
save, Replay file) stayed shut and said nothing.

## Outcome

LB and RB now stop on Details and on each assist chip, and A opens or changes them (`ui/pad-nav.ts`). A file control
pressed without the activation a browser needs says "Choosing a file needs a keyboard or mouse." (`ui/file-choice.ts`).
Tests: `src/game/app/pad-nav-picker-extras.dom.test.ts`, `src/ui/file-choice.dom.test.ts`,
`src/game/app/replay-viewer-pad-file.dom.test.ts`. Not tried with a real gamepad or browser. That a pad press gives no
activation is from the HTML rules, not measured. Typing by pad (name, chat, replay text) is unchanged.
