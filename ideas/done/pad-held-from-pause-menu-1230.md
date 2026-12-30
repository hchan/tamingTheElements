---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---
# A gamepad button pressed in the pause menu and held through Start acts in the fight

In the pause menu, pressing X (Weather) or the d-pad and then Start while still holding it resumed the fight with that
action on. Found by review with a mocked Gamepad API.

## Outcome

A button first pressed while the pause dialog is up is now ignored until it is let go; one held from before the pause,
and the stick, work as before. A and B resume on release and never attacked. Test:
`src/game/app/pause-pad-resume.dom.test.ts`. Not tried with a real gamepad or in a browser.
