---
status: done
added: 2026-12-19
priority: medium
size: S
sim: no
---

# In-progress triage, round 4

Goal: move ideas in ideas/in-progress that already shipped on main to ideas/done (idea:move). Stronger bar: a main commit
implements the Goal and the named test exists on main; the OPEN-slice bullet is rewritten to DONE with the sha and test path.
Excluded: every idea file touched by the three unmerged triage branches.

Closed (4): e2e-full-60s-timeouts-swiftshader-shots (d15422d97, d3722de2b; tests/e2e/stage-hazards.spec.ts),
dom-project-document-not-defined-flake (e735b80a9, 30d66cfe9; tests/repo/e2e-server.test.ts),
weather-particle-art (ba5cb824d; src/game/fx/weather-particles-view.test.ts),
arena-floor-art-r2-minors-rest (4acb941cc; tests/repo/arena-floor-contrast.test.ts).
Kept open on purpose: giant-heroes-size-for-speed (Not built list), rokcore-reprep-after-rematte (no named test),
terrain-chips-water-raf-starve (twin already in done, needs a human look), coord-tick-builder-gate-queue-line (not built),
splash-and-montage-art, ouroth, wispera, t8b (OPEN slices) and every idea with an OPEN slice or Owed item.
