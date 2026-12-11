---
status: done
priority: low
added: 2026-12-10
---
# Milder static tuning, flag-on balance re-measure (hot-dot-static-milder-measure-slice)

Static (OtKind.static, status 22) tuned from 2 dmg / 20 ticks for 80 (8 dmg max) to 1 dmg / 20 ticks for 60 (3 dmg max) in OT_SPECS; the test pins the new numbers. STATIC_ENABLED stays false, so default behaviour is identical (no SIM_VERSION bump, no baseline re-record).

Measurement (measurement, not estimate): balance:compare arcade, Normal AI, withOverTime forced on locally (reverted), STATIC_ENABLED forced on via a local env hack (reverted). 1v1 `--roster full` 16 seeds; 2v2 `--team-size 2` at 16 seeds (default is 8). Deltas vs a control run (withOverTime only), same seeds:
- 2v2 old static (2/80): zephra +7.6pp, pax +10.4pp (confirms the earlier NO-GO at 16 seeds). Milder (1/60): zephra +4.1pp (50.0 to 54.1%), pax +2.8pp (50.5 to 53.3%), every other hero within 1.9pp; all 24 heroes 42.4-61.1% (glimmaw 61.1%, control 62.0%). Max move 4.1pp, under 5.0pp.
- 1v1 milder: zephra +3.6pp (53.9 to 57.5%), every other hero within 1.3pp of control. Outside 40-60: lavax 64.7, ouroth 61.7 (control), abyssor 39.1 and treenoc 39.7 (control 39.7 and 40.2, moves of -0.6 and -0.5pp). The absolute 40-60 bar fails only through the withOverTime control and noise-sized shifts; static itself moves nobody beyond zephra.
- Verdict GO on the isolation criterion (static alone moves no hero over 5.0pp in 2v2 or 1v1). Zephra is still the one mover (+3.6 to +4.1pp), and burning/venom riders remain the larger balance question.

Future work: the go-live flip (STATIC_ENABLED true, SIM_VERSION bump, golden and baseline re-record) comes together with the other over-time riders.
