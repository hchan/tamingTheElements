---
status: done
added: 2026-12-02
sim: no | size: S | blocked-by: merge of a63e6aa (floor veil) and aea6326 (ground shadow boost)
---

# Water and air screenshot pair with floor veil plus shadow boost

## Problem

The floor veil (a63e6aa) darkens the arena floor and the ground shadow boost (aea6326) strengthens character shadows. Neither was checked together. The art director noted Curomo's water shadow is still faint.

## Proposed fix

After both merge, take one real-game water stage and one air stage screenshot (play-local skill, headless) and check that shadows still read on the darker floor. If Curomo's water shadow is still faint, raise the water boost for that case.

## Test

The two screenshots (water, air) saved under `.scratch/` and reviewed by the art-director agent; if tuning changes, the existing arcade-floor-contrast shot spec still passes.

Closed 2026-12-08: both blockers merged (39b8d8acb floor veils, ef75bc25b shadow boost); the shadow contrast check was recorded as no change needed (air 2.09:1, water 1.53:1, f9ec1f43a).
