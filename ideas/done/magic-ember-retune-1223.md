---
status: done
priority: medium
added: 2026-12-23
---

# Retune Ember magic cost to 1000 (dark)

## Problem

With `withMagic` on, Ember at cost 2000 / lock 750 cost fiara -5.1 to -6.4 pp (2v2 arcade, vs magic off), missing the 5.0 pp M11 bar. See ideas/brainstorm/archon-magic-resource.md "Fiara diagnosis".

## Proposed fix

`MAGIC_SPELLS[Ember]` cost 2000 -> 1000, lock stays 750 (src/core/data/arcade-magic.ts). Dark data: no SIM_VERSION bump, goldens unchanged.

## Test

`src/core/sim/systems/arcade/magic-spells.test.ts` ("Ember costs 1000 with a 750-tick lock", fails on the old 2000). Tournament: 2v2 arcade scripted, 128 seeds, withMagic on vs off.

## Outcome

Done 2026-12-23. Test: src/core/sim/systems/arcade/magic-spells.test.ts; magic-math.test.ts and magic-read.test.ts updated for the new cost. Goldens and baselines unchanged. Tournament (measurement, 128 seeds from 5000, 8448 matches per variant, 1408 games per hero), on minus off pp: pax -2.6, cyclonius -2.5, echo -1.8, rokcore -1.4, ishimi -0.8, fiara -0.4, sindarosa +0.5, treenoc +0.9, morblass +0.9, lavax +1.6, curomo +2.2, wispera +3.4. Max |d| 3.4: GO for M11 (bar 5.0 pp).
