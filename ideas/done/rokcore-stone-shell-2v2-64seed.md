---
status: done
priority: medium
added: 2026-12-11
---
# Rokcore Stone Shell 2v2 at 64 seeds

Goal: re-check the 8-seed 2v2 GO from [rokcore-stone-shell-balance-measure](rokcore-stone-shell-balance-measure.md) at 64 seeds (8-seed 2v2 wobbles about 5pp by itself; Rokcore moved +3.6pp in 1v1). Measurement only: no retune, no flag flip, `git diff main -- src tests` empty. Method as in [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md).

Method: two `git archive` tree copies of main under the worktree `.scratch/on` and `.scratch/off`, differing only in `STONE_SHELL_ENABLED` (src/core/data/arcade-traps.ts) and `ARCADE_AI_SHELL_ON` (src/core/agents/scripted-ai/arcade-shell.ts), both true in `on`. In each: `balance:compare --ruleset arcade --team-size 2 --seeds-2v2 64` with `--baseline <scratch json> --record` (writes the report to the scratch path, not the real baseline), through `tools/ci/cpu-slot.ts`, single-threaded per run, 17664 matches per run. The first launch was SIGTERMed by the environment (exit 144) and rerun detached. The released 24-hero 2v2 set (`--roster full` cannot combine with `--team-size 2`).

Result (measurements, 2026-12-11, 64 seeds): verdict GO. The largest flag-on minus flag-off move is Rokcore +1.7pp; every hero is within 5pp. Stalemates 0 and timeouts 0 in both runs. Melee vs ranged cross win rate 51.4% (off) -> 51.1% (on).

| Hero | Off % | On % | Change pp |
|---|---|---|---|
| rokcore | 50.7 | 52.4 | +1.7 |
| ouroth | 50.8 | 49.5 | -1.3 |
| zephra | 54.3 | 53.2 | -1.1 |
| wispera | 57.5 | 56.5 | -1.0 |
| glimmaw | 47.8 | 48.7 | +0.9 |
| vortigal | 49.7 | 50.5 | +0.8 |
| quarrak | 50.9 | 51.6 | +0.7 |
| fiara | 50.7 | 50.1 | -0.6 |

All others within 0.5pp (abyssor -0.2, brazgor -0.3, curomo +0.2, cyclonius +0.2, durrok +0.3, echo +0.2, hyalia +0.1, ishimi +0.0, kindrel +0.4, lavax +0.2, morblass +0.4, nykra -0.1, pax -0.1, sindarosa -0.5, treenoc -0.4, umbrel -0.2).

Reading: the 8-seed echo -3.3 was noise (echo +0.2 here). Rokcore's 2v2 gain is small (+1.7pp, 52.4% still near the field top half but under zephra and wispera); 1v1 +3.6pp stayed under the gate at 16 seeds. Raw reports were in the worktree `.scratch/on-rec.json` and `off-rec.json` (not committed).

Remaining: flip both flags with a SIM_VERSION bump and re-recorded goldens/baselines (a separate sim brief). Parent: ../brainstorm/signature-slot3-rokcore.md.
