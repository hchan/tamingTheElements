---
status: done
added: 2026-12-08
sim: no
priority: medium
---

# Training chunk load failure

`src/game/app/training.ts` loads `../boot/phaser-config` and `./training-setup` with `void import(...).then` and no `.catch`. If either chunk fails to load, the Training page silently has no fight. Practice already shows `showErrorScreen(node, 'Practice could not start', ...)`. Add a `.catch` on both that shows 'Training could not start', only while the page is still mounted, with a dom test.

Done: `.catch` on both chunk loads shows 'Training could not start' while mounted; tests in `src/game/app/training.dom.test.ts` (the mounted case fails without the change).
