---
status: done
priority: medium
added: 2026-12-10
---
# Measure HoT rider and tag-partner mending flag-on balance

Measurement only: force HOT_ENABLED (steal-health mending rider) and HOT_PARTNER_ENABLED (tag-partner mending) on locally, balance:compare arcade 1v1 full roster and 2v2.
Measurement (hot-dot-hot-measure-slice, 2026-12-10, measurement not estimate): balance:compare arcade, Normal AI (aiLevel 3), 1v1 `--roster full` (24 heroes, 16 seeds) and `--team-size 2` (8 seeds). withOverTime was forced on locally (tournament never sets it; reverted, not committed), same method as hot-dot-bleed-static-measure-slice. Runs: control (withOverTime only), +HOT_ENABLED, +HOT_ENABLED+HOT_PARTNER_ENABLED (2v2 only). Deltas vs the control; the control alone already moves the baseline (1v1 lavax +10.1pp, ouroth +7.4pp, sindarosa +5.4pp; 2v2 glimmaw +16.3pp), so the burning/venom riders are the larger question and 2v2 at 8 seeds is noisy.
- HOT_ENABLED 1v1: max move vs control wispera +3.1pp (40.5% to 43.6%), vortigal -1.1pp, all others within 0.7pp; range 39.4-64.7%, outside 40-60: abyssor 39.4, lavax 64.7, ouroth 61.7 (the control's same three; none new). Verdict NO-GO on the stated bar (not all 24 in 40-60%), but the flag itself adds nothing; the miss is the control's.
- HOT_ENABLED 2v2: umbrel +6.6pp (42.9% control to 49.5%), wispera +4.9pp, vortigal -3.3pp; all heroes 41.3-62.5%, glimmaw 62.5 (control 62.0). Verdict NO-GO (umbrel exceeds 5.0pp; 8 seeds, partly noise).
- HOT_PARTNER_ENABLED (with HOT_ENABLED) 2v2: umbrel +8.7pp (51.6%), wispera +7.6pp (58.7%) vs control; vs HOT alone max wispera +2.7pp; range 41.8-61.4%. Verdict NO-GO (umbrel and wispera over 5.0pp vs control). Wispera and umbrel are the heal-rider users, so the direction is plausible, not just noise; re-measure with more seeds before retuning.
- Both flags stay default false. No retune, no SIM_VERSION bump, no baseline re-record.
- Re-measured with 24 seeds (hot-dot-hot-2v2-seeds-measure-slice, 2026-12-10, measurement): see ideas/done/hot-dot-hot-2v2-seeds-measure-slice.md. The 8-seed umbrel +6.6/+8.7pp was largely noise (24 seeds: +1.8 / +2.7 to +3.8pp); wispera under partner mending is real (+5.5, +7.6pp).
