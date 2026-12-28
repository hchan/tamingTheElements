---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Whole fights stay under the screen flashing limit, and Reduce motion calms every fight effect

## Goal

Effects were tuned one at a time. Nobody has measured a whole fight. Record real fights frame by frame (busiest cases: a team fight
with supers, assists, weather and a knockout) and measure how often a large part of the screen flips between bright and dark. The
usual safety limit is three flashes in any one second over a quarter of the screen. Then play the same fights with Reduce motion on
and confirm shakes, flashes, zooms and big moving effects are calm. Fix what a player would notice. A clean result is valid.

## Files

- `ideas/done/calm-fight-options-1227.md`

## Outcome

Clean result, no code change. A temporary browser spec (removed; no test is kept, nothing changed to guard) stepped real fights two
ticks per drawn frame on a virtual clock and compared luminance on a 192x108 copy of the canvas. The detector was proven first:
flashing 30 % of the canvas at about 6 per second read 6, saturated red read 6, 20 % of the canvas stayed under the area rule.

Worst count of flashes in any one second (limit 3):

| Fight | over 25 % of screen | over 10 % | red over 25 % | largest one-step change |
| --- | --- | --- | --- | --- |
| 1v1 Fiara v Pax, about 56 s | 1 | 3 | 0 | 57 % |
| 1v1, browser asks for reduced motion | 1 | 2 | 0 | 54 % |
| 2v2, supers, assists, knockout, about 22 s | 0 | 3 | 0 | 29 % |
| 2v2, Reduce motion setting on | 0 | 1 | 0 | 15 % |

The 1v1 fights covered the weather kinds, ambient lightning and storm, stage hazards, supers and the knockout into the round end.

Reduce motion: camera shake went from up to 25 px to 0, zoom from up to 1.135 to 1.0, and ambient particles, shock rings, streaks and
pops to 0, both with the in-game setting and with the browser preference. Stills of the 2v2 setting run keep the K.O. and round
cards, tag call, assist and super banners, damage numbers, hit spark, hazard warnings, status chips and super art. A small body tint
on a hit stays by design. Code reading agrees for weather, ambient, terrain and backdrop layers.

The day and night sky tint (read only) eases over 3 s once per 15 s at no more than 0.32 alpha, and snaps with Reduce motion: no
flashing risk seen.

Seen in passing, not changed: in a 2v2 super the ASSIST banner is partly covered by the stunned notice.

Unproven:

- Frames were sampled every two ticks on a small copy; 25 % of the canvas stands in for the visual-field rule.
- One match-up per team size, one seed, demo arenas only; the 2v2 run did not show a weather call taking effect.
- The knockout colour drain is not in the numbers (the virtual clock did not draw it). A live probe showed it plays once per
  knockout, one drain and return.
- The measured sky tint, online play, real GPU hardware and other refresh rates.
- 1v1 with the in-game setting and 2v2 with the browser preference were not run (both set the same flag).
