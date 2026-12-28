---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Old or damaged saved data no longer stops the game or a screen from opening

## Goal

A returning player may have saved data that is damaged, cut off, from an older build or simply of the wrong type: World Tour
progress, survival best, daily challenge and climb records, key and gamepad bindings, volume, display name, guest token, lessons
done, replays. Feed each reader bad values through the real modules and check that it neither throws nor yields a value the screen
cannot show (NaN, undefined, an unknown hero, a negative count), and that good neighbouring data is kept. Fix what a player would
notice. A clean result is valid.

## Files

- `src/game/app/damaged-saves.test.ts`
- `src/game/input/pad-bindings.test.ts`
- `src/game/platform/storage/pending-bindings.ts`
- `src/game/app/tour-clears.ts`
- `src/game/platform/input/pad-bindings.ts`

## Progress

- DONE slice: one table-driven test over the stored keys, and fixes for what it found.

## Outcome

Checked with the real modules in `src/game/app/damaged-saves.test.ts`: empty, cut-off and wrong-typed text, wrong shapes, huge and
non-finite numbers, and a `getItem` that throws, for survival best, climb rung, daily best and line, damage numbers, game speed,
volumes, mute, touch layout, gamepad buttons and dead zone, guest token, hero lesson, keys-moved note, practice pointer, tutorial
done, playtest recording, first-run hint, chat preferences and reports, bonus medals, board game, tour run, online rest, left-page
note, display name, the save, and both unfinished-write notes. No reader threw.

Fixed:

- A key-change note such as `{}` reset the saved key bindings to the defaults.
- A World Tour note such as `{}` added a clear that never happened.
- A gamepad map saved before Cleanse had its button, with a swap onto that button, lost every rebind
  (`src/game/input/pad-bindings.test.ts`). Now only the two swapped rows go back to their defaults.

Left as they are (report only):

- One bad field in the save (key bindings, garrison hero, ladder) marks the whole save invalid (`src/core/save`, not edited). A
  backup is tried, and Settings shows an alert with Import.
- A tour run with an unknown hero or a bad retry count is dropped whole, and a gamepad map with two stored rows on one button is
  discarded whole. Both are pinned by existing tests.
- A hand-edited survival best such as 1e308 would be shown as is.
- The replay store accepts a record with an empty header and no inputs; only a hand-made record looks like that. Not tried in the
  viewer.

Unproven: no browser run, so no screen was opened with damaged data in a real browser.
