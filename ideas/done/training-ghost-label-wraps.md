---
status: done
added: 2026-12-01
---
# Training Ghost row label wraps to two lines

Sim: no. Size: S.

## Problem

Found in the enabled-state screenshot (training-ghost-enabled-shot): "Ghost: Newest (2026-12-01) P1" wraps in the panel button ("(2026-12-" / "01) P1"), splitting the date at the ASCII hyphen.

## Proposed fix

In `ghostReplayLabel` (src/game/app/training-panel-model.ts) join the date parts with U+2011 non-breaking hyphens so the date stays whole.

## Test

training-panel-model.test.ts asserts the date has no ASCII hyphen; training-panel-view.dom.test.ts expected strings use U+2011. A real-game screenshot of the enabled Ghost row is owed (no e2e run in this WP).

Separate, seen once on the PC short lane (1 of 2 attempts): page error `Cannot read properties of null (reading 'add')` from Phaser `initialize.graphics` via the hitbox overlay while the training scene mounts. Check whether the overlay creates graphics before the scene factory is ready.
