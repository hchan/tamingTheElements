---
status: idea
sim: yes
added: 2026-11-28
priority: medium
---

# Steer bolt: sim system and tests

In `projectileSystem` add a steer step: one dir8 step toward the owner's held direction every N ticks, clamped to 90 degrees from the spawn dir, updating `dir` and `vx/vy` together; ends on owner swap, team change (parry) or rock. Unit tests for determinism and the clamp. Depends on steer-bolt-data-field. One hero opts in only after a balance run.

Parent: [archon-projectile-steering](../done/archon-projectile-steering.md). Sim claim.

## Remaining

Sim step landed (done/steer-bolt-sim-system-step). Left: one hero opts in via steerEveryTicks/steerMaxTurns after a balance run.
