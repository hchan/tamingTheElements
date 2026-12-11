---
status: done
sim: yes
blocked-by: steer-bolt-sim-system
added: 2026-11-28
priority: medium
---

# Steer bolt: scripted AI handling and art

Scripted AI predicts straight shots (`scripted-ai/attack.ts`, `observation.ts`); add steer awareness or accept dodging by distance. Renderer: a trail that bends. Depends on steer-bolt-sim-system; pick the first hero there.

Parent: [archon-projectile-steering](../done/archon-projectile-steering.md).

## Closed 2026-12-10

Closed 2026-12-10: the sim step landed ([step](steer-bolt-sim-system-step.md)); hero opt-in was tried twice and is balance NO-GO, parked behind off data fields ([sim system](steer-bolt-sim-system.md), [retrial](steer-bolt-retrial-slice.md)). No scripted-AI or src/game steer code exists on main, and with no hero using steer, AI awareness and the bending trail have nothing to act on. Any new hero trial is a fresh idea that would carry both.
