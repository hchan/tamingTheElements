---
status: done
added: 2026-12-08
priority: low
sim: no
size: S
---

# Play path: failed Phaser chunk leaves a blank page

`enterPlay` in src/game/app/main.ts wiped `#app` then awaited the Phaser chunk import and `createGame` with no catch, and the caller dropped the rejection. A failed chunk or throwing `createGame` left a blank page and an unhandled rejection.

Fixed: `enterPlay` catches and calls `showErrorScreen(app, 'The game could not start', ...)`. Test: "play path > shows an error screen when Phaser fails to start" in src/game/app/main.dom.test.ts (failed before the fix).
