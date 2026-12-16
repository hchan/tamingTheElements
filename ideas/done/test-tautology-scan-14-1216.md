---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 14

Scope: src/core/sim/systems and src/core/data tests not covered by scans 8 and 10. Four tightenings, test only.

| file | fix |
|---|---|
| ambient-effects.test.ts | rain and wind constants must be above 0 (a 0 constant passed the row-equals-constant check) |
| arcade-stun-rare.test.ts | flinch ticks pinned to [12, 16, 20], not just "<= 20" |
| abilities.test.ts | dropped `expect(slot) >= 0` on a loop constant; translucency asserted off before the cast |
| roster24-b2.test.ts | wall test bounded above by start + lunge cap, not only x >= 0 |

Proved red by mutation: rain constant set to 0, and HIT_STUN_TICKS heavy entry changed. The abilities and roster24-b2 changes are tightenings, not proved red. Note: the "stops at a wall" test never reaches a wall (the caster lunges right toward the foe to x=210), so it does not test wall clamping.
