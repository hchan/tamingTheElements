---
status: done
added: 2026-12-18
priority: low
sim: no
---

# hud small pure modules mutation audit (1218ar)

Audit of stun-secs, hit-tier-label, cut-numbers (src/game/hud). 7 mutants: 6 killed by the new audit tests.
Survivor: `Math.trunc(tier)` -> `Math.floor(tier)` in hit-tier-label.ts is equivalent (negative values clamp to 0 by Math.max). No action needed.
Note: src/game/menu, help, tutorial do not exist; src/ui small modules (element-marks, subline) are trivial.
