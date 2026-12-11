---
status: done
priority: high
added: 2026-12-09
---

# Fix red 1209: smooth-movement frame 33

Cause: Arcade hero push-apart (SIM_VERSION 126) slides the charger back after contact; the spec asserted monotonic drawn x over all 40 ticks. Spec now limits the monotonic check to the hold and release. Render code is correct.
