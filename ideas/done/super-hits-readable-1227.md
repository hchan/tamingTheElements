---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: visual
---

# Super damage numbers show on top of the Super close-up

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
- Fix and unit test in; pictures taken on the PC; temporary spec removed.

## Outcome

Real problem for all 21 heroes, fixed for the damage number only. The gold Super number now draws at `CUTIN_DEPTH + 0.5`
(`src/game/fx/shock-parts.ts`), so it is over the close-up and a tide crest, and under the chain banner and the Hud. The
test `draws over the super close-up and a tide crest on it` in `src/game/fx/shock-view.test.ts` fails without it.

Real-game pictures (PC, 1280x720, one fresh page each, three ticks after the first hit; local, not committed), in
`.scratch/remote-e2e/20261227-233432-short-27147c/fetch/.scratch/shots/shr/`:

- curomo, lavax, wispera, zephra: no number can be read before, a solid number after (`curomo-plain-before.png`,
  `.scratch/remote-e2e/20261227-233432-short-27147c/fetch/.scratch/shots/shr/curomo-plain-after.png`).
- abyssor: a faint ghost before, solid after. pax (hits later, close-up already fading): slightly washed before, solid after.
- High contrast (brazgor) and reduced motion (ishimi): the number reads in the after picture.

Picture note: under manual stepping numbers only age on drawn frames, so two casts on one page leak numbers into the
second picture. The first run did that and was thrown away.

Not covered:

- The struck fighter stays under the close-up until 600 ms (up to 240 ms after the hit).
- The "hide damage numbers" setting never covered the gold number or the white hit numbers, and still does not.
- Only the first hit was pictured, and no online rollback was run (the number's lifetime is unchanged).
