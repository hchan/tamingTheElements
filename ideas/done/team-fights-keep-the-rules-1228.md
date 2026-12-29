---
status: done
added: 2026-12-28
priority: medium
sim: no
class: qa
---
# Random 2v2 and 3v3 Arcade fights keep the fight rules on every tick.

Play seeded random team fights straight in the sim, with every released hero, and check after each tick that slows add up,
benched and knocked-out heroes stay out of the fight, round resets clear the round and a replayed snapshot gives the same hash.

## Files
`src/core/sim/systems/arcade/team-fights-rules.test.ts`
`src/core/sim/systems/arcade/team-fights-rules-kit.ts`

## Outcome

Test: `src/core/sim/systems/arcade/team-fights-rules.test.ts` (rules in `team-fights-rules-kit.ts`), 14 fights, 39,341 ticks,
about 15 s. A one-off sweep of 890 more fights (3,824,519 ticks, all 24 heroes) found two faults, reported to the owner of
the rule change and stepped round here:

- A tagged-out hero healed above its rest cap (and an assist that heals itself above it) loses that health on a later rest
  tick: `src/core/sim/systems/rest.ts:43`. Turn on `Strict.restCap` to see it.
- A tidal slow can leave half a thousandth of speed behind: `src/core/sim/systems/status.ts:134`. Turn on `Strict.speed`.

Also seen once, not a fault: a parry that reflects a shot can put the parrier one over that ability's live limit until the
shot is gone (`src/core/sim/systems/arcade/guard.ts`, `parry`), which the shared property rule does not allow for.
