---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# The Sudden Death timer no longer covers the life bars and super meters

Seen in PC pictures of a third-round Sudden Death on the water stage (1280x720):

- the "SUDDEN 29" timer is drawn over the inner ends of both life bars and over the super meters;
- three flat, bright blue octagons lie on the floor and look like unpainted placeholder shapes;
- during a super banner the "Press to join in (J)" box sits on the band and the orb counters draw over it;
- the combo tally can overlap the "WATER +HP" label.

- Goal: the timer and boxes keep clear of the bars, meters and banner; the blue shapes are explained, and painted if they are a real effect.
- Acceptance: a unit test per overlap that fails before the fix, and before and after pictures of Sudden Death and a super banner,
  including high contrast.
