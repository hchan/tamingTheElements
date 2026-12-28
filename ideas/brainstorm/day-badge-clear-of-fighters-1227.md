---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# The DAY / NIGHT badge in a fight covers fighters and crowds the status chips

## Goal

The DAY / NIGHT badge (and the SKY weather word that shares its place) has one fixed place inside the top HUD band, clear of the
timer, win circles, tag portraits, status chips, orbs, the join-in prompt, the charge chip and the playfield.

## Files

- `src/game/fx/weather-paint.ts`
- `src/game/fx/weather-paint.test.ts`
- `src/game/fx/sky-badge-place.test.ts`

## Progress

- Cause: the badge used the cast weather badge's slot (x 830, y 142) and slid down under any status chip, to y 153-187 with one
  chip row and into the playfield (y 200) with two.
