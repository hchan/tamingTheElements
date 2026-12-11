---
status: done
added: 2026-12-10
priority: medium
---

# Snapback forced swap (dark)

Slice of `mvc-snapback`. `forceSnapback(world, sink, attackerTeam, enabled = SNAPBACK_ENABLED)` in `src/core/sim/systems/arcade/snapback.ts` (the sink is a required argument because `performSwap` emits events). Checks `snapbackAllowed`, spends `SNAPBACK_COST`, sends the victim's active hero to the bench via `performSwap` (first living bench hero enters with the tag entrance), restores the victim's tag cooldown (none booked), and locks the attacker `SNAPBACK_RECOVERY_TICKS` through `supportCastUntil`. Default off, nothing calls it, no SIM_VERSION bump, goldens unchanged. Tests: `snapback.test.ts`.

Remaining (in `mvc-snapback`): the triggering button/command is undecided; wiring it into a system needs a SIM_VERSION bump.
