---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: balance
parent: mvc-dash-roll-cancel
---
# Roll trigger-range and landing-distance sweeps (dark, measurement only)

Goal: the cooldown/recovery sweep ([mvc-roll-superjump-sweep-1223](mvc-roll-superjump-sweep-1223.md)) found no set under 5 pp. Measure the other levers with ROLL_ENABLED and ARCADE_AI_ROLL_ON on (cooldown/recovery stay 240/36): ROLL_TRIGGER_PX 63 and 117 (default 90, -30% / +30%), ROLL_LAND_PX 17 and 31 (default 24), 1v1 full roster 16 seeds against a fresh flag-off run; 2v2 only for a set that passes 1v1. GO = no hero moves 5 pp or more. Knobs made env-driven locally and reverted; no src or fixtures change.

## Outcome

Measurements: 16 seeds, 4416 matches per run, `pnpm balance:compare --ruleset arcade --roster full`, roll flags `ROLL_ENABLED` + `ARCADE_AI_ROLL_ON`, cooldown/recovery 240/36, deltas of win rate against a fresh flag-off run of the same tool on this main (flag-off vs committed baseline: no failure). The trigger range applies to both the sim roll and the AI trigger (one constant). Single run per set. All four sets are NO-GO in 1v1, so no 2v2 run (per the brief).

| set | mode | beyond 5 pp | max move | heroes beyond 5 pp | GO/NO-GO |
|---|---|---|---|---|---|
| trigger 63 px (-30%) | 1v1 | 4 of 24 | 8.4 (kindrel -8.4) | kindrel, durrok, quarrak, treenoc | NO-GO |
| trigger 117 px (+30%) | 1v1 | 2 of 24 | 6.8 (kindrel -6.8) | kindrel, durrok | NO-GO |
| landing 17 px (-30%) | 1v1 | 4 of 24 | 9.8 (kindrel -9.8) | kindrel, durrok, ishimi, hyalia | NO-GO |
| landing 31 px (+30%) | 1v1 | 4 of 24 | 6.5 (brazgor +6.5) | brazgor, sindarosa, kindrel, durrok | NO-GO |

Findings: kindrel and durrok recur in every set (kindrel -6.8 to -9.8, together with the earlier cooldown sweep: kindrel -7.0 to -7.3), so the roll itself shifts those two heroes whatever the knob; trigger 117 is the closest (2 of 24, 6.8 max). Recommendation: roll stays off; next, a per-hero look at kindrel and durrok (why the roll hurts them) rather than another global sweep. Outcome: the ROLL_ENABLED "Left" cell in docs/design/dark-flags.md is updated. Raw reports were kept in `.scratch/rs/` (not committed). No golden, baseline or SIM_VERSION change; `git diff main -- src tests/fixtures` is empty.
