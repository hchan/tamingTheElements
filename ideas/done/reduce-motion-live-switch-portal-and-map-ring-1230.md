---
status: done
added: 2026-12-30
priority: low
sim: no
class: bug
---
# Reduce motion turned on with a screen up did not stop the portal embers or the map ring

The style files stop CSS motion as soon as the choice changes (the system setting, or another tab's Settings). Two loops are not
CSS: the portal button's canvas embers asked about Reduce motion only when the hover or focus began, and the World Tour map's
current-pin ring is an SVG `animate`, decided when the map was built.

## Outcome

The ember loop asks on every frame and settles on the still glow. The map carries a still ring that the style rule swaps in.
Turning the choice off again with a screen already up starts motion only on the next hover (embers) or the next visit (map).
Test: `src/ui/screens/motion-switched-live.dom.test.ts`.
