---
status: done
priority: low
added: 2026-12-08
---
# Over-time control drift: burning vs venom split (overtime-control-drift-split-measure)

Measurement only, no source diff committed. Local hacks (reverted): withOverTime forced on in run-match-sim.ts, an env var filtering OT_RIDERS by kind, 2v2 seeds raised 8 to 16. balance:compare arcade Normal AI, 16 seeds, 1v1 `--roster full` and `--team-size 2`. Four configs: none (flag on, no riders), both (burning+venom, bleed/static/mending stay off), burn only, venom only. Deltas in pp vs none.

| hero | mode | none % | both | burn only | venom only |
|---|---|---|---|---|---|
| lavax | 1v1 | 54.9 | +11.4 | +11.4 | 0.0 |
| ouroth | 1v1 | 54.3 | +7.1 | +6.0 | -1.3 |
| sindarosa | 1v1 | 55.6 | +4.3 | +4.2 | -0.2 |
| curomo | 1v1 | 50.3 | -4.6 | -2.7 | -1.9 |
| pax | 1v1 | 44.3 | -3.3 | -3.3 | 0.0 |
| hyalia | 1v1 | 54.1 | +3.0 | -0.4 | +3.6 |
| ishimi | 1v1 | 52.7 | +1.9 | 0.0 | +4.4 |
| glimmaw | 2v2 | 45.9 | +16.6 | +16.3 | +0.6 |
| quarrak | 2v2 | 50.8 | -7.3 | -7.6 | +0.3 |
| rokcore | 2v2 | 47.6 | +7.3 | +5.7 | -0.6 |
| wispera | 2v2 | 57.1 | -5.7 | -3.8 | -1.9 |
| hyalia | 2v2 | 55.7 | -5.4 | -1.1 | -3.8 |
| sindarosa | 2v2 | 42.1 | +3.8 | +5.2 | -1.9 |
| ouroth | 2v2 | 50.0 | +4.9 | +4.6 | +0.8 |
| fiara | 2v2 | 53.5 | +4.1 | -1.1 | +3.8 |

Other heroes within 3pp. (This run's "both" lavax +11.4, ouroth +7.1, sindarosa +4.3, glimmaw +16.6 differ slightly from the earlier +10.1/+7.4/+5.4/+16.3: different none control and seeds.)

Finding: burning is the cause of every large drift (lavax, ouroth, sindarosa 1v1; glimmaw, quarrak, rokcore 2v2). Venom alone stays within 4.4pp everywhere (largest: ishimi +4.4, fiara and hyalia 1v1/2v2 about 4pp, mostly shifts the other way from burning).

Next retune target: the burning rider (OT_SPECS[burning]: 25-tick period, 100 ticks, 2 dmg, 3 stacks, i.e. up to 6 per pulse), carried by crimson-fire, scorch-breath and fire-blast. Per-rider (which of the three) was not split here; the next slice should measure burning with 1 stack cap or 1 dmg and per fire ability. Bleed retune stays on hold until burning is retuned. Defaults unchanged (flag-default n/a).
