---
status: done
added: 2026-12-23
priority: medium
parent: mvc-dash-roll-cancel
sim: no
---
# Roll and super jump sweeps (dark, measurement only)

Goal: measure (1) roll cooldown/recovery sets 180/28 and 320/40 (plus the dark 240/36 for reference) in 1v1 full roster and 2v2, flag on vs flag off; (2) super jump cooldown 360, 420, 500 at Hard (speed 1500, recovery 24 fixed, 300 re-run as control). GO = no hero moves 5 pp or more. The knobs were made env-driven locally for the runs and reverted (`git diff main --stat -- src tests/fixtures` is empty); no golden, baseline or SIM_VERSION change.

## Outcome

All numbers are measurements: 16 seeds, 4416 matches per run, `pnpm balance:compare` (`--ruleset arcade --roster full` 1v1; `--team-size 2 --seeds-2v2 16` 2v2; `--ai-level hard` for super jump), roll flags `ROLL_ENABLED` + `ARCADE_AI_ROLL_ON`, super jump flags `SUPER_JUMP_ENABLED` + `ARCADE_AI_SUPER_JUMP_ON`. Roll deltas are against a flag-off run of the same tool on this main (1v1 flag-off vs the committed arcade-full-baseline: max 1.3 pp, so the baseline is slightly stale; 2v2 flag-off recorded to `.scratch`, the committed 2v2 baseline is 8 seeds and stale). Super jump deltas are against arcade-hard-baseline (flag-off control matched it exactly, 0.0 everywhere). Reading "cd/rec" as roll cooldown/recovery ticks, the order the retune idea used. Single run per set; Hard AI is noisy, so read as estimates.

| set | mode | beyond 5 pp | max move | worst heroes | GO/NO-GO |
|---|---|---|---|---|---|
| roll 180/28 | 1v1 | 4 of 24 | 7.3 (kindrel -7.3) | kindrel -7.3, wispera +6.0, brazgor +5.4, ouroth +5.4 | NO-GO |
| roll 240/36 (dark) | 1v1 | 3 of 24 | 7.0 (kindrel -7.0) | kindrel -7.0, brazgor +5.7, durrok -5.7 | NO-GO |
| roll 320/40 | 1v1 | 3 of 24 | 8.4 (ishimi +8.4) | ishimi +8.4, durrok -7.6, pax -7.3 | NO-GO |
| roll 180/28 | 2v2 | 4 of 24 | 6.8 (ouroth -6.8) | ouroth -6.8, quarrak +6.6, morblass -5.7, treenoc -5.4 | NO-GO |
| roll 240/36 (dark) | 2v2 | 1 of 24 | 7.1 (treenoc -7.1) | treenoc -7.1, lavax -4.9 | NO-GO |
| roll 320/40 | 2v2 | 4 of 24 | 7.3 (treenoc -7.3) | treenoc -7.3, quarrak +6.6, ouroth -6.0, zephra +6.0 | NO-GO |
| super jump cd 300 (control) | Hard 1v1 | 6 of 24 | 10.4 (rokcore -10.4) | rokcore -10.4, zephra -7.8, abyssor +6.0, ishimi +6.0 | NO-GO |
| super jump cd 360 | Hard 1v1 | 3 of 24 | 7.9 (rokcore -7.9) | rokcore -7.9, morblass -6.2, zephra -5.7 | NO-GO |
| super jump cd 420 | Hard 1v1 | 2 of 24 | 11.2 (rokcore -11.2) | rokcore -11.2, brazgor +5.1 | NO-GO |
| super jump cd 500 | Hard 1v1 | 4 of 24 | 7.1 (hyalia +7.1) | hyalia +7.1, sindarosa -6.8, brazgor +6.0, fiara -6.0 | NO-GO |

Findings: the cd 300 control reproduces the earlier 6 of 24. Beyond cooldown 300 the count is 3, 2, 4 (not monotone), and no set brings the max under 7 pp, so a global cooldown will not reach GO. rokcore is the one hero that recurs (-7.9 to -11.2 at 300 to 420); the other heroes change from set to set, which looks like noise at 16 seeds of Hard AI. Roll: no cooldown/recovery set clears 5 pp; the moved heroes differ per set (kindrel, ishimi, treenoc, ouroth, quarrak), so cooldown and recovery are the wrong lever.

Recommendation: do not flip either flag. Next code slice (dark, if wanted): `mvc-super-jump-per-hero-dark` aimed at rokcore with a repeat run at more seeds; for the roll, a different lever (trigger range or landing distance) rather than another cooldown sweep.
