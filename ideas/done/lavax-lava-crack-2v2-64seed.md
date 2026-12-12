---
status: done
priority: medium
added: 2026-12-12
---
# Lavax Lava Crack 64-seed 2v2 re-check

Goal: re-check the 8-seed GO of [lavax-lava-crack-balance-measure](lavax-lava-crack-balance-measure.md) at 64 seeds in Arcade 2v2, with `LAVA_CRACK_ENABLED = true` and `ARCADE_AI_LAVA_ON = true`. Measurement only: no retune, no baseline re-record, no SIM bump. The flags were flipped only in a throwaway worktree (now removed); this branch has no src change. Parent: ideas/brainstorm/signature-slot3-lavax.md.

Result (measurement, 2026-12-12, 64 seeds, 2v2, stalemates 0, timeouts 0 in both runs): verdict GO against the 5pp gate.
- Lavax 48.3% (flags off, 64 seeds) -> 50.3% (flags on, 64 seeds): +2.0pp, the largest move of any hero. Smallest: glimmaw -1.1pp. No hero beyond 5pp. Melee vs ranged 51.4% -> 51.3%.
- 1v1 not re-measured (the 16-seed 1v1 run of 2026-12-10 gave Lavax +0.5pp, GO).
- Control: the same 64-seed 2v2 run with both flags off. The 8-seed arcade-2v2-baseline is stale at 64 seeds (zephra +5.7pp vs baseline in both runs, ishimi +4.0, quarrak -4.3), so the delta is flags-on vs this control, not vs the baseline. Both runs show the same zephra FAIL against the baseline; it is seed-count noise and not caused by the flags.

Command (flags-off control in the plain tree; flags-on in a tree with both constants flipped to true), each detached through cpu-slot:

```
TTE_CPU_SLOT_NO_CANCEL=1 TTE_CPU_SLOT_TIMEOUT_MS=7200000 TTE_CPU_LOAD_WAIT=1 nohup tsx tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out .scratch/<on|control>.json
```

| hero | control | flags on | delta |
|---|---|---|---|
| abyssor | 47.0% | 47.4% | +0.4pp |
| brazgor | 54.5% | 54.3% | -0.2pp |
| curomo | 50.5% | 49.7% | -0.8pp |
| cyclonius | 43.8% | 43.8% | +0.0pp |
| durrok | 51.7% | 51.4% | -0.3pp |
| echo | 51.0% | 50.7% | -0.3pp |
| fiara | 49.2% | 49.2% | +0.0pp |
| glimmaw | 48.0% | 46.9% | -1.1pp |
| hyalia | 50.1% | 50.1% | +0.0pp |
| ishimi | 53.5% | 53.2% | -0.3pp |
| kindrel | 50.5% | 51.6% | +1.1pp |
| lavax | 48.3% | 50.3% | +2.0pp |
| morblass | 48.9% | 49.0% | +0.1pp |
| nykra | 44.9% | 45.6% | +0.7pp |
| ouroth | 52.2% | 51.5% | -0.7pp |
| pax | 50.7% | 51.1% | +0.4pp |
| quarrak | 51.1% | 51.0% | -0.1pp |
| rokcore | 49.9% | 50.1% | +0.2pp |
| sindarosa | 41.5% | 41.4% | -0.1pp |
| treenoc | 48.4% | 47.6% | -0.8pp |
| umbrel | 52.4% | 52.6% | +0.2pp |
| vortigal | 50.7% | 50.2% | -0.5pp |
| wispera | 56.6% | 57.0% | +0.4pp |
| zephra | 54.6% | 54.5% | -0.1pp |
