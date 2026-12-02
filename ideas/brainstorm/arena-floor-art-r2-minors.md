---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Arena floor art round 2 minors (air Echo rim, gale telegraph, super-air shot, gale border screenshot)

## Problem

Art review round 2 of the arena-floor work left four minors: (1) the Echo hero's rim/outline reads weakly on the air floor; (2) the gale telegraph's interior underlay alpha is off against the floor; (3) the super-air shot has had no art pass; (4) the gale border is covered by a unit test only, with no real-game screenshot. Related but separate ideas: arena-floor-contrast-air-water, arena-floor-look-after-noise-fix.

## Proposed fix

Check each against a real-game screenshot (play-local skill) on the air arena: adjust the Echo rim colour or width, tune the gale telegraph underlay alpha, give the super-air shot an art pass in the roster style, and capture a gale-border screenshot into the visual review set.

## Test

A screenshot of each item in the builder report; the existing floor/hero contrast test (ideas/done/floor-hero-contrast-test.md) stays green and gains an Echo-on-air case.
