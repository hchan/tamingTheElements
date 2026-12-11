---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shorten trainingPanel (long function)

`trainingPanel` in src/game/app/training-panel-view.ts is 92 lines. Move `clipRows`, `frameLine` and `comboLine` to module-level
functions (`clipRowsFor`, `frameLine`, `comboLine`) that take their inputs as arguments. DOM and behaviour unchanged.
