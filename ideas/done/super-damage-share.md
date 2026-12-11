---
status: done
added: 2026-11-12
priority: medium
---

# Supers are the largest single damage source in Arcade (15.9%)

From docs/ABILITY-AUDIT.md finding 4. Super deals 54 to 60 base damage (beam 5 x 12, vortex 6 x 9, quake 3 x 20, tide 50 plus slow) after a 40-tick freeze, and the meter fills at 800 pm of damage dealt. Check hit counts per super in a tournament and consider tide (single hit 50) against vortex (up to 54 only if the target stays inside a 480 box); balance the four archetypes before adding more. SIM_VERSION bump.

## Result (2026-12-09, SIM_VERSION 134, no sim change)

Measured with `pnpm sim:match --tournament --ruleset arcade --seeds 2 --roster full --json`, summing `damageByAbility` over all 276 pairings (`pnpm ability:usage` only covers the two ability slots, not supers or Snag). Super is now 33.5% of Arcade damage (was 15.9% at the audit with 12 heroes); next: melee-or-status 4.7, entangling-vines (Snag) 4.3, charge 2.7, lure-orb 2.5, static-mote 2.5; every other ability is 2.4% or less.

Balance gate on the same main: `balance:compare --ruleset arcade` (24 heroes, 1v1) has 0.0 pp deltas and every hero is in 40-60% (treenoc 40.5, morblass 59.0, 4 stalemates). The 2v2 run was started and stopped unfinished (load).

Decision: no tuning. The share is high, but supers hit both sides symmetrically and the whole 24-hero fit (life, damagePm, `ARCADE_SUPER_PM`) was made with supers at 1000 pm; a global super cut would move every hero's win rate and need a roster refit plus baseline and golden re-records while other SIM_VERSION bumps are in flight. Revisit only as a roster-wide refit (`ARCADE_SUPER_PM` is the per-hero lever, morblass 800).
