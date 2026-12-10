---
status: done
priority: low
added: 2026-12-08
---
# Re-measure HoT rider and partner mending 2v2 with 24 seeds

Measurement only (measurement, not estimate; 2026-12-10): arcade 2v2 `tools/sim/balance.ts --ruleset arcade --team-size 2`, Normal AI, 24 seeds on two seed sets (seed 1 and seed 1001), 24 heroes in 2v2 pairs as released. Control = withOverTime forced on; then +HOT_ENABLED; then +HOT_ENABLED+HOT_PARTNER_ENABLED. Flags, withOverTime, seeds forced locally only and reverted (git diff of src/ and tools/ empty). Deltas in pp vs the control.
- HOT_ENABLED: seed 1 wispera +3.7, umbrel +1.8, vortigal -1.9, cyclonius -1.7, quarrak -1.6; seed 1001 umbrel +1.8, wispera +1.6, treenoc -1.2. Nobody above 5.0pp on either set. Verdict GO for the rider alone.
- HOT_ENABLED+HOT_PARTNER_ENABLED: wispera +5.5 (seed 1, 50.5 to 56.0%) and +7.6 (seed 1001, 51.8 to 59.4%), above 5.0pp on both sets; umbrel +3.8 and +2.7, ouroth +1.8 (seed 1); all others within 1.8pp. Verdict NO-GO for partner mending (wispera).
- Was the 8-seed result noise? Umbrel largely yes (8 seeds: +6.6 / +8.7pp; 24 seeds: +1.8 / +2.7 to +3.8pp, under 5). Wispera partly: the HOT-alone +4.9 shrank to +1.6 to +3.7, but its partner-mending gain (+7.6 at 8 seeds) is confirmed (+5.5, +7.6) and is a real effect, not noise.
- Both flags stay default false. No retune, no SIM_VERSION bump, no baseline re-record. Next: HOT rider alone could flip; partner mending needs a smaller heal share for wispera before it can.
