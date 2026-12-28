---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# The DAY / NIGHT badge in a fight has one fixed place under the round timer, clear of fighters and chips

## Goal

The DAY / NIGHT badge (and the SKY weather word that shares its place) has one fixed place inside the top HUD band, clear of the
timer, win circles, tag portraits, status chips, orbs, the join-in prompt, the charge chip and the playfield.

## Files

- `src/game/fx/weather-paint.ts`
- `src/game/fx/weather-paint.test.ts`
- `src/game/fx/sky-badge-place.test.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen.dom.test.ts`

## Progress

- Cause: the badge used the cast weather badge's slot (x 830, y 142) and slid down under any status chip, to y 153-187 with one
  chip row and into the playfield (y 200) with two.

## Outcome

The badge is centred at x 640 with its top at y 128 (bottom 155): under the WINS captions, above the weather charge chip (y 156)
and the playfield (y 200). It no longer moves with status chips. Its words are 18 px instead of 20 px so it fits there. The
"Press to join in" plate of a 1v1 against the computer lost its default paragraph margins (47 px tall, now 21 px), because it
covered the new place.

Tests: `src/game/fx/sky-badge-place.test.ts` (failed on the old place) and `src/game/app/join-in-screen.dom.test.ts` (failed on
the tall plate).

Pictures from a PC run with a temporary spec (12 of 12 passed; 1v1, 2v2, 3v3, 1920x1080, high contrast, reduced motion):
`.scratch/shots/day-badge/1v1-720-after.png`, `.scratch/shots/day-badge/3v3-1080-after.png`,
`.scratch/shots/day-badge/1v1-720-before.png`.

Not covered: the cast weather badge still uses the right-of-centre place and slides under status chips; the badge, like the rest
of the HUD, still draws over the Super close-up, now inside the top band. The join-in plate has a fixed CSS size, so in a window
narrower than about 1000 px it can reach the badge again.
