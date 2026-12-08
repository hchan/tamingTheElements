---
status: done
added: 2026-12-01
sim: no
size: S
---

# Arena floor contrast on air and water, and related stage-noise follow-ups

## Problem

The art-director approved the stage-noise fix (branch `worktree-agent-adbebead213ea8b67`; see done ideas `stage-noise-shot-red-1201`
and `qa-r30-echo-air-contrast`) with follow-ups:

a. The air and water floors need a darker, less saturated tone, and Echo and Curomo need a rim light or contact shadow; Echo nearly vanishes on air.
b. Telegraph and hazard squares on water and air need a stronger border.
c. Pale hazard-sized slabs sit at the left and right edges on earth and water; check whether they are cropped decor.
d. The earth crystal is too bright and competes with the fighters.
e. The water puddles and reeds and the fire speckle should drop about 30% in alpha under telegraphs.

## Proposed fix

Tune the floor palettes (a), add a rim light or contact shadow for the two heroes (a), strengthen the telegraph border (b), identify and
fix or crop the edge slabs (c), dim the earth crystal (d), lower decor alpha under telegraphs (e). Visual work: needs viewed
real-game screenshots and an art-director pass.

## Test

Extend the floor/hero luminance contrast test (`floor-hero-contrast-test` family) with a per-element threshold for Echo on air and Curomo on water, and a telegraph-border contrast check; both fail on the current art.

## Progress

- 2026-12-01 (arena-floor-contrast-air-water): follow-up a floor veil done (air 0.5 to 0.58, water 0 to 0.4, pinned in terrain-tiles.test.ts). Still open: rim light or contact shadow for Echo and Curomo, b, c, d, e (and terrain-floor.ts held by another builder).
- 2026-12-08 (merged branch worktree-agent-afa3261327df3e8cd onto main): kept main's veil alphas (fire 0.14, water 0.4, air 0.6) and `GALE_WARN`; added the darker, less saturated veil colours (`FLOOR_VEIL_COLORS`, `floorVeilColor`), firmer water and air telegraph borders (`WARN_OUTLINE`, hazard-look.ts) and a cool contact pool under each fighter on air (stage-shade.ts, `AIR_SHADE_*`); test `src/game/fx/floor-contrast-air-water.test.ts`. Still open: Curomo contact shadow or rim light on water, c (edge slabs), d (earth crystal), e (decor alpha under telegraphs).
