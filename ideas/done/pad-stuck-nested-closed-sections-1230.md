---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Gamepad and Tab do not stop on a section inside a closed section (Safari before 17.4)

## Goal

Help has sections inside sections (Moves, then one per hero), and so do the picker's Details. Without
`Element.checkVisibility` (Safari before 17.4) the summary of an inner section counted as a stop while the outer
one was closed. It cannot take focus, so the d-pad, LB, RB and Tab wrap could not get past it.

## Outcome

`tabStops` checks every closed section above a control, not only the nearest. Browsers with `checkVisibility`
already hid these. Found by reading a fake-gamepad walk in happy-dom; not tried in a real Safari.
Test: `src/ui/tab-wrap-old-browser.dom.test.ts`.
