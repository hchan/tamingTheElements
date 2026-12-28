---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Old or damaged saved data never stops the game or a screen from opening

## Goal

A returning player may have saved data that is damaged, cut off, from an older build or simply of the wrong type: World Tour
progress, survival best, daily challenge and climb records, key and gamepad bindings, volume, display name, guest token, lessons
done, replays. Feed each reader bad values through the real modules and check that it neither throws nor yields a value the screen
cannot show (NaN, undefined, an unknown hero, a negative count), and that good neighbouring data is kept. Fix what a player would
notice. A clean result is valid.

## Files

- `src/game/platform/survival-best.ts`

## Progress

- OPEN slice: one table-driven test over every stored key, and fixes for what it finds.
