---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Trim the weather-particles e2e: no 30-frame wait, rotate the kinds by UTC day

Goal: drop the frames(page, 30) per kind on non-SHOT_DIR runs (state() already draws 2 frames; keep 30 only when SHOT_DIR is set; use expect.poll on state() if emitters need more ticks). Rotate kinds [1,2,3,4] by UTC day with pickDaySubset (2 slots, 2 kinds per night); TTE_E2E_WEATHER_PARTICLES_FULL=1 or SHOT_DIR runs all 4. Keep the eclipse fade and the reduced-motion test every night.

Acceptance: about 45 s of the recorded 94 s saved (estimate). All 4 kinds run within 2 days. File: tests/e2e/weather-particles.spec.ts.

## Outcome

Measured on the PC (short lane): the kinds test went from 84 s to 11.6 s on a rotating night (2 kinds) and 18.5 s with TTE_E2E_WEATHER_PARTICLES_FULL=1 (all 4); reduced-motion test unchanged (16 to 17 s); whole spec 1m48s to 34 s (45 s full). Spec: tests/e2e/weather-particles.spec.ts.
