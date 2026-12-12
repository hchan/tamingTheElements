---
status: idea
added: 2026-12-12
priority: high
sim: yes
size: S
---

# Bench-heal AI flip (79edfc750) fails the 2v2 balance check

Found by the Fiara Ember Moth builder (2026-12-11, 8 seeds, rebased tree): with `ARCADE_AI_BENCH_HEAL_ON` true, brazgor +7.0 pp and ouroth +5.5 pp in 2v2, over the 5 pp rule. 79edfc750 checked 1v1 only. With only the Ember Flutter change they moved +0.5 / -0.5, so the flip is the likely cause (not separately measured).

- Measure: 64-seed 2v2 `balance:compare` on main with the flag on vs off (cpu-slot).
- If it holds: retune the bench-heal AI (threshold or cooldown) or turn the AI flag off, with a stated reason and re-recorded baselines.
- Parent: [support-bench-heal](support-bench-heal.md).
