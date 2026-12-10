---
status: done
priority: low
added: 2026-12-08
---

# Support bench heal remaining slice

Mending pulses clamp to restCap on the bench; scripted AI uses the bench heal.

Mending pulses on a benched hero now clamp to `restCap` (over-time.ts, test in bench-heal.test.ts); no golden or baseline moves, so no SIM bump. The scripted AI bench heal (arcade-kit.ts `benchHeal`, observation `benchHealIn`) is built but PARKED OFF (`ARCADE_AI_BENCH_HEAL_ON` false; tests pass the flag explicitly).

NO-GO numbers (flag on, SIM 154 trial, arcade 2v2 vs main's baseline): umbrel +9.8pp (60.9%, out of 40-60), quarrak -9.3, treenoc -7.0, cyclonius +6.5, hyalia -6.5, curomo +5.9, fiara -5.9, nykra +5.4 (8 past 5.0pp). 1v1 full roster unchanged. No retune done. Parent: [support-bench-heal](../brainstorm/support-bench-heal.md).
