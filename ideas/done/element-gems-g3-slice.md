---
status: done
priority: low
added: 2026-12-09
sim: yes
---

# Element gems G3 slice: earth and air effects

Slice of ideas/done/element-gems-g3.md (design: docs/design/element-gems.md). Adds the six earth and air power-ups behind `GEMS_ON` (still false, so no hash or golden moves and no SIM_VERSION bump). Built on the G2 branch (`element-gems-g2-slice`), which must merge first. Rolling boulder (first hit does not end the bullet; `hitMask` 2 marks it spent), Stone skin (damage taken 700 pm), Quake step (a dash ending staggers a foe within 140 px for 20 ticks), Pulling gust (a hit lunges the foe 80 px toward the caster, set after the hit's knockback), Tailwind (walk speed 1250 pm), Slipstream (an extra tick off each running ability cooldown every 2nd tick). Code in `arcade/gem-earth-air.ts` and `arcade/gem-power.ts` (pure reads, shared with movement to avoid an import cycle); hooks in `projectile.ts`, `arcade/hit.ts`, `movement.ts`, `arcade/gems.ts`. Numbers are estimates for `balance:compare` when G5 turns gems on.

## Remaining

- Quake step has no landing trigger (the arena has no jumps); only the dash end is wired.
- Slipstream covers the four ability cooldowns, not the dash or weather cooldowns.
- Pulling gust does not clamp the pull to the caster's position (a foe adjacent to the caster can be pulled through).
- Boulder pierce is skipped for melee and supers (projectile path only); Giant/Skin combine multiplicatively.
- `balance:compare` not run (gems are off); tune in G5.
