---
status: done
priority: low
added: 2026-12-08
---

# Support bench HUD events slice

Goal: partner cleanse event carries `boost` (armed entry boost) so the bench HUD mapper can place cleanse and boost markers.

Done: partner cleanse event carries `boost: 1` (target already present); mapper emits cleanse + boost markers. SIM_VERSION 148, goldens re-recorded (event payload). Remaining: wire the mapper into the Arena loop; tagIn.target is never emitted by the sim (the tagIn branch is dead; boost marker now comes from the cleanse event).
