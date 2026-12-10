---
status: done
added: 2026-12-08
priority: high
---

# Arcade retune after hero push-apart (SIM_VERSION 126)

Follow-up of qa-r3-hero-push-apart: fighters no longer stack, so melee lost its stacked-hit advantage and the Arcade
baselines moved. Re-recorded numbers (win rate old -> new, 1v1 and full roster): brazgor 45.7 -> 63.3, glimmaw 55.0 -> 67.3,
pax 52.7 -> 61.1, morblass 56.0 -> 60.9, curomo 47.0 -> 37.0, durrok 48.4 -> 34.2, nykra 49.2 -> 33.2, treenoc 50.3 -> 37.8;
melee vs ranged cross 48.0 -> 38.9 (MIN_CROSS .42). 2v2: abyssor 65.2 (band .35-.65).

Do: retune Arcade numbers (ARCADE_RACE_NUMBERS and the melee/ranged balance) so every hero is back inside 40-60 (2v2 35-65) and
the cross is at or above .42, then switch the three `it.fails` in tests/repo/balance-gate.test.ts back to `it`. Also
decide the pinned stalemate seed hyalia vs umbrel 3986495513 (now in RESIDUAL in tests/repo/arcade-stale-seeds.test.ts).
Sim change: needs SIM_VERSION bump and a re-record.

Done: SIM_VERSION 127, 12 hpPm rows with exact 2v2 offsets (docs/BALANCE.md "Arcade 1v1 life retune after the push-apart"). Residual: hyalia vs umbrel stalemate accepted; abyssor 2v2 left to arcade-2v2-life-refit-after-stun-v124.
