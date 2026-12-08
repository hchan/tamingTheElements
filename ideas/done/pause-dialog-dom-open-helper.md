---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pause dialog DOM test: open() helper

`src/game/a11y/pause-dialog.dom.test.ts` repeated `createPauseDialog({ onResume: vi.fn(), ... })` 14 times. A local `open(o)` helper now builds it (assigning the module-level `dialog`), so only `createPauseDialog(` appears once.
