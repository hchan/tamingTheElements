---
status: done
priority: low
added: 2026-12-08
---

# Steer bolt retrial (gentler settings)

Goal: retry Umbrel spore-burst opt-in with gentler steer settings, max 3 balance rounds.

## Result: NO-GO, stays parked (data fields off, no sim change)

`balance:compare --ruleset arcade --roster full` (measurement, all 24 heroes), baseline Umbrel 55.6, Morblass 59.0:
- Round 1: every 8 ticks, max 1 turn: Umbrel 49.2 (-6.4pp, FAIL), Morblass 62.8, Ishimi 51.1.
- Round 2: every 20, max 1: Umbrel 51.6 (-4.0), Morblass 62.5 (out of 40-60), Kindrel 47.0.
- Round 3: every 40, max 1: Umbrel 51.2 (-4.4), Morblass 62.2 (out of band), Ishimi 49.5.
Morblass lands about 62.5 in every round (its Umbrel matchup flips), so interval and turn count do not fix it; a retrial would need another hero or a compensating Morblass change (not allowed here). 2v2 not run (1v1 already failed). Shipped data unchanged.
