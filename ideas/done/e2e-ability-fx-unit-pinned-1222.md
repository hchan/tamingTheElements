---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Drop ability-fx e2e tests whose assertions unit tests already pin

Owner priority: faster full e2e. Remove tests in tests/e2e/ability-fx.spec.ts whose every assertion is covered by unit tests
(src/game/fx/ability-aura*.test.ts etc.); keep any test with an uncovered assertion. Acceptance: summed test time drops 30% or more.

## Outcome

Removed 5 of 14 tests from tests/e2e/ability-fx.spec.ts (rock-armour, adrenaline, fire-dance buff auras; fire heal HEAL pop; reduced-motion Rock Armour aura). Summed test time 121.0 s -> 78.2 s = -35.4% (acceptance 30%).

Kept (assertion with no unit coverage): the three cast "no page errors" tests, snag lash + SNAG word, snag pop under chips (hudTextSizes layout), and the four super burst tests (real race -> element -> shape through the runner, page errors).

Mapping, one row per dropped e2e assertion:

| Dropped e2e assertion | Unit test covering it |
| --- | --- |
| rock-armour: PRIMARY by rokcore grants the buff | src/core/sim/systems/abilities.test.ts "Rock Armour (rokcore, primary): 75% decrease for 3 s" |
| adrenaline: PRIMARY by pax grants the buff | abilities.test.ts "Adrenaline (pax, primary)" |
| fire-dance: SECONDARY by lavax grants the buff | abilities.test.ts "Fire Dance (lavax, secondary)" |
| aura list contains [rockArmour, plates], [adrenaline, chevrons], [fireDance, flames] | src/game/fx/ability-aura-view.test.ts "draws one aura per active ability status" (exact triples) and ability-aura.test.ts "each buff has its own shape" |
| aura gone after the buff ends (step 400 > 150/150/250 ticks) | abilities.test.ts (effects revert at 150/150/250 ticks) and ability-aura-view.test.ts "forgets an aura when its status ends" |
| fire heal: HEAL pop over the caster at full HP | NEW src/game/fx/ability-aura-view.cast.test.ts "a HEAL word pops over the caster when the Fire Heal slot goes on cooldown, even at full HP"; heal itself: abilities.test.ts "Fire Heal (fiara, primary)"; word style: pop-word-style.test.ts |
| reduced motion: Rock Armour aura still drawn | NEW ability-aura-view.cast.test.ts "reduced motion still draws the Rock Armour aura"; also ability-aura.test.ts "reduced motion holds still" |

Two new unit tests were added because the view-level reduced-motion and HEAL-pop assertions had no unit coverage. Vitest on ability-aura*, super-burst*, abilities.test.ts, status.test.ts, status-audit-1218q.test.ts, pop-word-style.test.ts: 10 files, 67 tests passed.

tests/repo/fixtures/e2e-raw-waits.json: ability-fx.spec.ts expects floor 18 -> 14. The five removed tests held 4 static expect calls (the buff loop and the heal/reduced tests), all re-pinned above.

Timings (PC short lane, all passed):
- Baseline raw-20261223-004517-short-159d08: 14 tests, sum 121.0 s, load1 avg 6.7 max 8.03.
- After 1 raw-20261223-004911-short-ac8cc9: 9 tests, sum 155.7 s, load1 avg 20.4 max 31.4 (load-distorted, supers 23-33 s; not used).
- After 2 attempt raw-20261223-010117-short-b6d066: stuck in queue with a stalled log for 570 s, cancelled by me (exit 130), no result.
- After 3 raw-20261223-013645-short-62dded: 9 tests, sum 78.2 s, load1 avg 10.2 max 10.4.
