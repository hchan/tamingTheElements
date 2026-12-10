---
status: done
priority: low
added: 2026-12-08
sim: yes
---

# Element gems G2 slice: fire and water effects

Slice of ideas/done/element-gems-g2.md (design: docs/design/element-gems.md). Adds the six fire and water power-ups behind `GEMS_ON` (still false, so no hash or golden moves and no SIM_VERSION bump): Homing shot (sign-step steering toward the slope that meets the foe), Double missile (hit size and damage 2000 pm at spawn), Giant (damage and knockback 2000 pm, hurtbox capped at 1500 pm, restored on expiry or round reset), Splitting shards (3 small uncounted shards on a hit or at the arena edge, with a 6-tick foe grace), Tidal slow (60 % of speed for 100 ticks via the super-slow status), Bubble guard (absorbs one hit whole). Code in `arcade/gem-effects.ts`; hooks in `projectile.ts` and `arcade/hit.ts`. The gem team block gains a `grown` slot (GEM_T 4). Numbers are estimates to tune with `balance:compare` when G5 turns gems on. Known gap: a bubble-absorbed Ice Blast still applies its own slow.
