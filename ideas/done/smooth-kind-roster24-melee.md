---
status: done
added: 2026-11-29
---
# Smooth kinds for roster24 melee abilities

sim: no | size: small | blocked-by: none

SMOOTH_KIND in src/game/fx/ability-smooth.ts had 8 entries and none for the roster24 melee sprites. Verified all melee boxes are drawn through ProjectileView melee with a clock (arena-draw.ts), so added emberBite, hoofCrash, kelpLash, forgeGore, abyssFlash, bristleStomp, scorchBreath, tentacleLash and talonRake as 'shock' (grow-in and fade; no ground ring since RING has no entry). tuskGore, stoop and wyrmCoil were already mapped. Test added in ability-smooth.test.ts.
