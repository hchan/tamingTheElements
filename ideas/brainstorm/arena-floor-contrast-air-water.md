---
status: idea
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

## Progress (arena-floor-contrast-air-water WP, 2026-12-01)

Done: (a) darker, less saturated water and air floor veil (`FLOOR_VEIL_COLORS`, water veil alpha 0.3, in terrain-tiles.ts) and (b) firmer water and air telegraph borders (`WARN_OUTLINE`, hazard-look.ts); test `src/game/fx/floor-contrast-air-water.test.ts`.
Art-director revision: air veil now 0x22262e at alpha 0.62, gale border 3 px at alpha 0.9, and a cool dark contact pool under each fighter on air (stage-shade.ts, `AIR_SHADE_*`). Water is as approved.
Still open for a follow-up: a Curomo contact shadow or rim light on water, c (edge slabs), d (earth crystal), e (decor alpha under telegraphs).
The idea stays in brainstorm until those land.
