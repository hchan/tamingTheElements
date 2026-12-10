---
status: done
priority: low
added: 2026-12-08
---

# Bench heal AI: gentler trigger (dark)

`ARCADE_AI_BENCH_HEAL_BELOW_PM` 500 -> 300 and `ARCADE_AI_BENCH_HEAL_SAFE_FOE_PX` 360 -> 480 in `src/core/agents/scripted-ai/arcade-ai.ts`. `ARCADE_AI_BENCH_HEAL_ON` stays false: no sim change, goldens and balance +0.0pp, no SIM bump. Test: `arcade-bench-heal.test.ts` (fails with the old 500 line).

Measurement (2v2, 16 seeds instead of the baseline's 8, flag forced on locally, deltas vs a flag-off 16-seed run, one run at a time, TTE_CPU_LOAD_WAIT=1; estimates, 16 seeds is about +-3pp noise):

- 500 / 360 (old, earlier trial, 8 seeds): 8 heroes past 5.0pp, umbrel +9.8pp (60.9%).
- 300 / 360: max 5.4pp (kindrel), 1 hero past 5.0pp, umbrel +4.9pp (57.1%).
- 300 / 480 (shipped): max 5.1pp (ouroth), 1 hero past 5.0pp, umbrel +0.2pp (52.4%), stalemates 0, timeouts 0.

Verdict: much closer but still marginal (one hero at 5.1pp), so the flag stays OFF (NO-GO to flip). Parent: [support-bench-heal](../brainstorm/support-bench-heal.md).
