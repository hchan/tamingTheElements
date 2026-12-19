---
status: done
added: 2026-12-17
priority: low
---

# Weak assertions in src/core/sim/systems/arcade tests, part a

First 10 files alphabetically with weak assertions: aim, assist-cast, assist-hit, bench-heal, buffer, cc-silenced, charge, cleanse, combo, elemental.
Each weak check was measured twice (identical both runs) and pinned: cooldowns and untils with toBe (763, 1750, 31, 301, 250, 60), hit amounts with
toBeCloseTo (18.1896, 17.182176, 18.0048, 30.008, 33.44), the aim bullet with toHaveLength(1), CHORD_FLAG >> PRESS_COUNT with toBe(16).
combo.test.ts has only a `length > 0` filter inside a loop (not an assertion), left as is.

Mutation checks (each reverted): racePm + 7 in hit.ts fails the assist-hit, charge and elemental pins; ELEMENTAL_TICKS 251 fails cc-silenced;
ELEMENTAL_COOLDOWN_TICKS 1751 fails bench-heal; PRESS_COUNT 12 fails buffer. No production mutation was tried for aim (bullet count),
assist-cast (763 is a data cooldown) or cleanse (60 is set by the test itself, a setup echo).

## Part b: files left

gem-earth-air, gem-effects, gems, guard-parry, guard, hazard, hit-amount, hit, meter, ot-venom, over-time, push-apart, round-match, run,
still-cast-dark, super-chain, super, supers, support-cleanse, tag, terrain-blast, terrain-data-layout, terrain-earth-air, terrain-rounds,
terrain-weather, trap-chime, trap-lava, trap-maw, trap-moth, trap-tusks, trap-urchin, trap, walk, weather-charge (all `.test.ts`).
