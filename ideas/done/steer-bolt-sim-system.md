---
status: done
sim: yes
added: 2026-11-28
priority: medium
---

# Steer bolt: sim system and tests

In `projectileSystem` add a steer step: one dir8 step toward the owner's held direction every N ticks, clamped to 90 degrees from the spawn dir, updating `dir` and `vx/vy` together; ends on owner swap, team change (parry) or rock. Unit tests for determinism and the clamp. Depends on steer-bolt-data-field. One hero opts in only after a balance run.

Parent: [archon-projectile-steering](../done/archon-projectile-steering.md). Sim claim.

## Remaining

Closed 2026-12-10: sim step landed ([step](steer-bolt-sim-system-step.md)); the hero opt-in was tried twice and is balance NO-GO, parked behind the data fields (off): [hero opt-in](steer-bolt-hero-opt-in-slice.md), [retrial](steer-bolt-retrial-slice.md). Any new hero trial is a fresh idea.
