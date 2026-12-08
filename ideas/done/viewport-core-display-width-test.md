---
status: done
added: 2026-11-30
---

# viewport coreDisplayWidth test

`coreDisplayWidth` (src/game/boot/viewport.ts) had no unit test. Add one in src/game/boot/viewport.test.ts: with a stub scene
`{scale: {width, height, displaySize: {width}}}`, a plain view gives the display width and a wide view gives
`displayWidth * 1280 / viewWidth`.
