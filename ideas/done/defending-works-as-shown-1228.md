---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# A rope refused off a hero with no guard up no longer sparks like a block

## Goal

Prove, or fix, that every defensive action does what Help says and what the screen shows.

## Files

- `src/game/fx/defence-fx.ts`
- `src/game/fx/defence-fx.test.ts`
- `src/game/fx/defence-view.ts`
- `src/game/fx/defence-view.test.ts`
- `src/game/fx/defence-view-rig.ts`

## Outcome

The sim reports a Snag as `guarded` both when a guard wastes it and when the target has just taken too much stun to be roped. Both drew blue guard sparks; the second now sparks in the rope colour.

Tests: `src/game/fx/defence-fx.test.ts` (real match) and `src/game/fx/defence-view.test.ts` (wiring); both new cases failed before the fix.

Rule problems found and not changed here (they need a sim change, a `SIM_VERSION` bump and re-recorded goldens):

- Parrying a partner's assist swing stuns the point hero, who did not swing. `src/core/sim/systems/arcade/hit.ts` should tell `parry` in `src/core/sim/systems/arcade/guard.ts` not to stun when a melee's owner is not the attacker.
- A tapped parry of a Snag shows PARRY and still roots. `snagHit` in `src/core/sim/systems/arcade/snag.ts` should return while the parry window is open.
- A held guard does not stop the Brine Leech latch or the Lava Crack pool drip, only block-stun does. `src/core/sim/systems/arcade/trap.ts` should ask `isGuarding` at both places.

Kept as it is: parrying a bomb stuns its planter from any distance. `src/core/sim/systems/arcade/trap.test.ts` pins that on purpose; it also applies to minions, which may be worth a second look.
