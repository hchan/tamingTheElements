---
status: done
added: 2026-12-12
priority: high
sim: no
size: S
---

# Bench-heal AI flip (79edfc750) vs the 5 pp 2v2 rule: GO

Measurement only: no source change, no SIM_VERSION bump, no baseline re-record. Parent: [support-bench-heal](../brainstorm/support-bench-heal.md); earlier 64-seed run: [bench-heal-ai-64seed-measure](bench-heal-ai-64seed-measure.md).

## Method

Tree: main at 3e0f86deb (tree hash 15845d5d8ec861feed1a6e73bdfb8b829dc04c66), where `ARCADE_AI_BENCH_HEAL_ON = Boolean(1)`. `.scratch/run-flag.ts` (not committed) overrides the flag at runtime: it wraps `ArcadeTactics.prototype.applyInner` and sets `this.benchHealOn` from `TTE_FLAG` before each call, then calls `main()` of `tools/sim/balance.ts`. Each run under cpu-slot (`TTE_CPU_SLOT_NO_CANCEL=1 TTE_CPU_SLOT_LONG=1`):

`TTE_FLAG={0|1} tsx tools/ci/cpu-slot.ts -- tsx .scratch/run-flag.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out .scratch/2v2-f{0|1}.json` (24-hero released set, 17664 matches per run)
`TTE_FLAG={0|1} ... --ruleset arcade --out .scratch/1v1-f{0|1}.json` (1v1, default 16 seeds, 4416 matches per run)

## Results (measurements)

2v2, 64 seeds: stalemates 0 and timeouts 0 in both runs. Win rate off -> on (pp):
sindarosa 44.3->41.5 (-2.8), abyssor 49.2->47.0 (-2.2), ishimi 51.4->53.5 (+2.1), curomo -1.6, fiara -1.5, ouroth 50.8->52.2 (+1.4), cyclonius +1.1, lavax +1.1, vortigal +1.0, brazgor 53.6->54.5 (+0.9), umbrel -0.9, wispera -0.9, nykra -0.8, rokcore -0.8, durrok +0.8, morblass +0.6, treenoc +0.6, echo +0.5, pax +0.5, hyalia +0.4, zephra +0.3, glimmaw +0.2, quarrak +0.2, kindrel 0.0.

The flag-on and flag-off numbers equal the 2026-12-10 64-seed run exactly (same code path, deterministic), a sanity check of the runtime override.

1v1: all 24 heroes +0.0 pp, flag on equals flag off (stalemates 2 and timeouts 0 in both). Expected: the bench heal needs a partner, so 1v1 cannot reach it.

## Verdict: GO (keep `ARCADE_AI_BENCH_HEAL_ON` on)

Max move is sindarosa -2.8 pp, inside the 5 pp rule. The two heroes in the report, brazgor (+7.0 claimed) and ouroth (+5.5 claimed), measure +0.9 and +1.4 at 64 seeds. The 8-seed readings were seed noise (estimate: about 3 pp at 8 seeds, about 1 pp at 64), not a flag effect.

## Follow-ups

- Compare 64-seed 2v2 against the committed 8-seed `arcade-2v2-baseline.json` is noisy (zephra fails there with the flag on or off); re-recording that baseline at 64 seeds would remove the false reds. Not done here.
