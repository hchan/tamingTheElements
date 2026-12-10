---
status: done
priority: medium
added: 2026-12-10
---
# Pax Grave Tusks 2v2 at 64 seeds

Goal: settle the 2v2 NO-GO from [pax-tusks-balance-measure](pax-tusks-balance-measure.md) (8 seeds, zephra +9.3pp vs the baseline). The seeds option: main gained `--seeds-2v2 N` (2v2 only, default 8) while this ran; the runs used an equivalent local `--seeds 64`, dropped at merge in favour of main's flag. Then `balance:compare --ruleset arcade --team-size 2 --seeds-2v2 64` (equivalent) with `GRAVE_TUSKS_ENABLED = true` (local flip in src/core/data/arcade-traps.ts, reverted, `git diff HEAD -- src` empty) and once flag off as control. The AI plant rule stays off (`ARCADE_AI_TUSKS_ON = false`), so Pax's slot 3 is planted by the general trap AI, as in the 8-seed run. Note: `--roster full` cannot combine with `--team-size 2` (tool rejects it), so this is the released 24-hero 2v2 set, same as the 8-seed run.

Result (measurements, 2026-12-10, 64 seeds, 17664 matches per run, stalemates 0 and timeouts 0 in both): verdict GO. Largest flag-on minus flag-off move is zephra -1.1pp; every hero is within 5pp.
- Flag on minus off, per hero (pp): abyssor +0.5, brazgor -0.5, curomo +0.3, cyclonius -0.9, durrok +0.6, echo +1.0, fiara +0.3, glimmaw -0.1, hyalia +1.0, ishimi +0.0, kindrel -0.8, lavax -0.2, morblass -0.1, nykra -0.6, ouroth +0.2, pax +0.7, quarrak +0.5, rokcore +0.5, sindarosa -0.5, treenoc -0.4, umbrel +0.0, vortigal -0.2, wispera -0.1, zephra -1.1.
- Pooled rows: Pax 50.2% (off) -> 50.9% (on), +0.7pp. Zephra 54.3% (off) -> 53.2% (on), -1.1pp.
- Zephra +9.3pp at 8 seeds was noise from the 8-seed baseline: at 64 seeds the flag-off control alone has zephra at 54.3% vs the 8-seed baseline 48.9% (+5.4pp, FAIL with the flag off). So `arcade-2v2-baseline.json` is itself a noisy 8-seed sample (Pax 54.3% there, 50.2% at 64 seeds, flag off; quarrak 55.4 -> 50.9). Flag on vs the 8-seed baseline passes (largest quarrak -4.0, zephra +4.3).
- Raw reports were in the worktree `.scratch/on.json` and `off.json` (not committed). Run time about 60 to 80 min per run on a loaded Mac; two earlier attempts were SIGTERMed by the environment and rerun detached.

Remaining: flip with SIM_VERSION bump and re-recorded goldens/baselines (the 2v2 baseline should be re-recorded at more seeds with a stated reason, since the 8-seed one is noisy). Parent: ../brainstorm/signature-slot3-pax.md.
