---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probes: game views, hud and input helpers 4

Flipped constants and boundaries in `hud-math.ts`, `bench-heal-ready.ts` and `action-bar-cooldown.ts`. Seven `hud-math` mutants (combo key scale, bar grain hash cuts and step and alpha, bench portrait offset and size) and three cooldown octant edges survived; they are pinned in `src/game/hud/hud-views-4-mutation-probes.test.ts` (the named `views-4-mutation-probes.test.ts` already existed). `t >= 1` vs `t > 1` in `cooldownLook` is equivalent (ease is 0 either way): no test.
