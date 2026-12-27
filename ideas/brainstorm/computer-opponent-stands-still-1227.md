---
status: idea
added: 2026-12-27
priority: high
class: bug
---
# The computer opponent keeps fighting instead of standing still

Measured in ideas/done/computer-opponent-stuck-check-1227.md, cases 2 to 5:

- Echo and Pax stand still for up to 38 s (Ishimi and Morblass too, against a passive opponent): `chooseMovement` never walks a hero whose first ability is a buff.
- Hard heroes holding a cornered opponent can press into the wall without attacking (Ouroth 71 s, Brazgor).
- The step away after Snag can walk into the side wall.
- Hyalia paces behind a rock on the earth stage and never hits; cause not yet traced.

The fixes change computer play, so they move balance and recorded fights. Prepare them switched off first, measure 1v1 and 2v2, then switch on in one step.
