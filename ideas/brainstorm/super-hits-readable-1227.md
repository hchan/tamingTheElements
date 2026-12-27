---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# A player can see every Super hit and read its damage

## Goal

For all 21 released heroes the Super's first hit and its damage number are visible, not under the Super close-up.

## Finding (headless sim, level 1, 2026-12-27)

Each cell is the first hit in ms after the Super starts, the close-up opacity then, and in brackets how many hits the
Super lands. Gap is edge to edge. The close-up is at full opacity (92%) to 420 ms, then fades out by 600 ms.

| hero | shape | gap 0 px | gap 150 px | gap 350 px |
|---|---|---|---|---|
| lavax | beam | 360 / 92% (5) | 360 / 92% (5) | 360 / 92% (5) |
| sindarosa | beam | 360 / 92% (5) | 360 / 92% (5) | 360 / 92% (5) |
| curomo | tide | 360 / 92% (1) | 400 / 92% (1) | 600 / 0% (1) |
| ishimi | tide | 360 / 92% (1) | 360 / 92% (1) | 540 / 31% (1) |
| pax | quake | 360 / 92% (3) | 480 / 61% (2) | miss |
| rokcore | quake | 360 / 92% (3) | 600 / 0% (1) | miss |
| morblass | tide | 360 / 92% (3) | 400 / 92% (3) | 600 / 0% (3) |
| treenoc | quake | 360 / 92% (3) | 600 / 0% (1) | miss |
| wispera | vortex | 360 / 92% (6) | 360 / 92% (6) | miss |
| abyssor | tide | 360 / 92% (1) | 360 / 92% (1) | 520 / 41% (1) |
| brazgor | beam | 360 / 92% (5) | 360 / 92% (5) | 360 / 92% (5) |
| durrok | quake | 360 / 92% (3) | 600 / 0% (1) | miss |
| glimmaw | tide | 360 / 92% (1) | 400 / 92% (1) | 600 / 0% (1) |
| hyalia | vortex | 360 / 92% (6) | 360 / 92% (6) | miss |
| kindrel | beam | 360 / 92% (5) | 360 / 92% (5) | 360 / 92% (5) |
| nykra | tide | 360 / 92% (1) | 400 / 92% (1) | 600 / 0% (1) |
| ouroth | beam | 360 / 92% (5) | 360 / 92% (5) | 360 / 92% (5) |
| quarrak | quake | 360 / 92% (3) | 600 / 0% (1) | miss |
| umbrel | quake | 360 / 92% (3) | 600 / 0% (1) | miss |
| vortigal | vortex | 360 / 92% (6) | 360 / 92% (6) | miss |
| zephra | vortex | 360 / 92% (6) | 360 / 92% (6) | miss |

Every hero's opener at close range lands under a 92% close-up. The opener is the biggest hit, its hit-stop runs 200 ms
(360 to 560 ms), and the single-hit tides (curomo, ishimi, abyssor, nykra, glimmaw) have no other.

## Depths

Close-up: 20 (`CUTIN_DEPTH`), in the Arena scene. Under it: fighters 0, impact and rings 11, super flash 12, the gold
Super number and white pops 13. Over it: the unlanded tide crest 20.1, the chain banner 21, the whole Hud scene (health
bars, combo counter, grey numbers).

## Fix chosen (render only)

The gold Super number draws just over the close-up. Ending the close-up early on the first hit was rejected: the hit is at
360 ms and the normal fade starts at 420 ms, so it would gain only 60 ms (20 ms for a hit at 400 ms).

## Files

- `src/game/fx/shock-parts.ts`
- `src/game/fx/shock-view.test.ts`

## Progress

- Measured (table above).
