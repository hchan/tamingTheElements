---
status: done
added: 2026-12-17
priority: low
Sim: no
---

# Weak tests: arcade match `toBeGreaterThan(0)`

In `arcade-{maw,shell,urchin}-match.test.ts` the seeded (SETUP seed 11) 120-tick matches gave stable values over two runs: `plants` = 1 (all three), `firstPlant` = 0 (maw), 26 (shell). The `> 0`, `< TICKS / 2` and `>= 0` assertions became exact `toBe`. Tests only; no production change.
