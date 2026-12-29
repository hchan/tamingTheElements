---
status: idea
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
