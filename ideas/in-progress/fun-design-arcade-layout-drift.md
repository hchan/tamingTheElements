---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# FUN-DESIGN Arcade layout sizes drifted

`docs/FUN-DESIGN.md` quoted `ARCADE_E = 16`, `ARCADE_T = 18`, `ARCADE_W = 66`; `src/core/sim/state.ts` has 30, 26 and `HAZARD_BASE + HAZARD_STRIDE` (76), and the field lists were short. The doc now names the constants and lists the current fields. Test: `tests/repo/fun-design-arcade-sizes.test.ts` fails on any `ARCADE_[ETW] = N` in docs/ that differs from the code.
