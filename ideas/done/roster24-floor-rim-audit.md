---
status: done
added: 2026-12-01
---

# Floor rim for roster24 heroes that blend into floors

## Problem

`src/game/views/floor-rim.ts` only covered Kindrel (fire), Nykra (void) and Abyssor (water). Other roster24 heroes are as dark or grey as a stage floor and vanish on it.

## Proposed fix

Measured with `.scratch/roster24-floor-rim-audit/measure.py` (not committed; CIELAB, median of opaque sprite-sheet pixels vs median of the floor texture, `public/assets/img/floor/*.png`, Void = `background/void.png`). Floor medians Lab: fire 11/2/1, water 19/-5/-12, air 35/-1/-11, earth 17/2/6, void 50/0/0. Rule: sprite median within dE 15 of the floor median and at least 80% of opaque pixels within dE 25 of it; GLOW_SPRITES heroes (wispera, echo, lavax, hyalia, zephra, umbrel) excluded (they already draw a halo); air skipped (additive halo cannot lift a sprite on a bright floor).

Pairs added (dE / pixel share): fire abyssor 13.8/91%, ouroth 11.5/93%, vortigal 7.5/99%; water nykra 10.7/88%, vortigal 14.5/99%; earth abyssor 11.8/95%, brazgor 8.4/90%, durrok 11.7/82%, ouroth 5.4/96%, treenoc 14.6/97%, vortigal 5.0/100%; void pax 14.1/86%. Existing kindrel/fire (dE about 20), nykra/void, abyssor/water kept. Wispera (dE 17 on void, 85%) keeps its own glow halo, no table row. Tints reuse the existing halo: ice blue on fire/earth, amber on water, lavender on void.

## Test

`src/game/views/floor-rim.test.ts` lists each added pair (fails without the change) and asserts GLOW_SPRITES and the air floor have no rim.

## Follow-ups

- Bright-floor (air) rim: needs a dark non-additive pool like Zephra's; morblass (dE 15), ishimi (13), nykra (10) sit near the air floor.
- Screenshots of the new pairs (needs an e2e spec; none added in this WP).
