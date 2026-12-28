---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The world drawing of the busiest 3v3 fight should do no wasted work

## Goal

In the busiest 3v3 fights, the world drawing (heroes, shots, effects, floor marks; not HUD text) should do no wasted work and
create no growing number of objects. Count it in the real view modules under a counting Phaser stub and fix only what is
measurably wasteful or grows over a match, with no change to how anything looks.
