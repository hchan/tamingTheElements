---
status: done
added: 2026-12-27
priority: high
class: bug
---
# Online stays in step on many bad connections and with every hero

The Online checks for the new fight moves use one simulated connection (seed 5) and one pair of teams. That one setup already
found three faults. A fault that needs another hero, team size or connection would only show up as a broken match for a player.

- Goal: play many simulated Online matches (all released heroes, 1v1, 2v2 and 3v3, several delay, jitter and loss patterns) and look for
  disagreement between the two players, lost or doubled presses, repeated sounds or effects, and stalls that never recover.
- Acceptance: every fault found is fixed with a test that fails without the fix, or written up here; a small fixed set stays in the normal tests.

## Outcome

208 distinct simulated matches (measurement): 64 1v1, 64 2v2, 80 3v3, over 16 links (clean; 60, 120 and 200 ms; jitter; 1 and 10 percent
loss; blackouts; a relay that is clean, stalling or jittery; a slow side; a cut link; a long stall), all 24 released heroes in every team
size. No disagreement between the two players and no unrecovered stall. Two faults, both fixed:

1. A Tag pressed just before a hit-stop or KO slow motion was lost: the input delay carried it onto a tick on which the sim reads no
   commands. `LockstepSession` now stamps it again until one is read (`src/core/net/session.ts`; no sim rule or SIM_VERSION change). In 16
   2v2 matches (measurement): before, 106 of about 904 presses fell only on held ticks, 18 of which would have tagged; after, 0 of 887.
   Under rollback the carried Tag can land about 10 ticks late. Test: `src/core/net/session-tag-held.test.ts`.
2. An ability cast sound played twice or more for one cast when a rollback removed the cast and put it back at the same tick
   (`src/game/audio/cast-sounds.ts`; 7 times in 16 2v2 matches before, none after). Test: `src/game/audio/cast-sounds.test.ts`.

Not changed, because an effect or sound already played from a predicted tick cannot be taken back: in 16 2v2 matches, both players summed
(measurement), 26 of 2790 cast sounds were for a cast that did not happen, 16 casts that moved to another tick were heard twice, and some
damage, hit, tag and super events that moved were shown twice (damage: 140 extra on 3802 real).

Six matches stay in the normal tests: `src/game/app/online-many-links.test.ts`.
