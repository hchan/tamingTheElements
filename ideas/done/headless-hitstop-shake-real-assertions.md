---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Headless hit-stop and shake: real assertions

In `tests/e2e/headless-fixed-tick-shots.spec.ts` the hit-stop test only checks that the sim holds, and the shake test only that the probe returns a boolean. Assert the view-clock hold during hit-stop, and a nonzero camera offset when shake is on.

Done 2026-11-29: foe on screen (Fiara vs Echo; Lavax hid the foe), camera settled first, streak fan counted by pixels, hit-stop via sweepDrawn frozen flag, shake offset from camera().scrollX minus framing centre, shake-off shot.
