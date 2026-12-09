---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Training view probes: remove the arena update listener

`attachViewProbes` (src/game/app/training.ts) adds an `arena.events.on('update', ...)` handler and never removes it, so after dispose it keeps
calling `panel.setFrameData` / `panel.setCombo` on a detached panel. Remove it on the arena's shutdown/destroy (as src/game/fx/aim-view.ts) and on
the first tick where the page is disposed. Test: src/game/app/training-live.dom.test.ts.
