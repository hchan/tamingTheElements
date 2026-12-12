---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
parent: hot-dot-abilities
---

# Bleed and static world looks

Bleed (StatusId 21) and static (22) have HUD chips (BLEED, SHOCK) but nothing drawn on the fighter. Add STATUS_LOOKS / CUE_ELEMENT entries (earth, air) and drawDotLoop cases: bleed = drips from small cuts (not the WOUND slash), static = crackling motes (no lightning bolts). Reduced motion: still pose.

Done 2026-12-11: STATUS_LOOKS 21 (BLEED) and 22 (SHOCK), CUE_ELEMENT earth/air, drawDotLoop cases (cuts with drips; mote dots with straight ticks, no bolts); reduced motion is a still pose. Tests in status-dot-view.test.ts.
