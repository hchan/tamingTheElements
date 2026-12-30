---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---
# A resumed Board game showed another AI level on Versus

With a saved Board game waiting, ticking Board said "Your saved game resumes (Hard AI)" while the greyed AI level beside it
still showed the picker's own choice (for example Normal after a reload). The saved level is the one played.

## Outcome

The AI level row is hidden while Board is ticked over a saved game; unticking brings it back with the player's choice.
Test: `src/ui/screens/board-toggle.dom.test.ts`. Not checked in a real browser.
