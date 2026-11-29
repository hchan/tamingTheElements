---
status: done
added: 2026-11-29
sim: no
size: S
---

# Ghost row on the Training panel

After training-dummy-ghost-mode (serial). Add a Ghost row (Off / Last replay P1 / Last replay P2) to src/game/app/training-panel-model.ts; src/game/app/training.ts (168 L) loads the newest saved replay from the existing local replay store and calls dummy.setGhost(ghostAgent(replay, side)); row disabled with a note when no replay is saved. Player words only (no Classic/Arcade/ruleset/Capture).
Files: training-panel-model.ts, training-panel-model.test.ts, training.ts. Test: model row values and disabled state; dom test if the view needs it. Acceptance: picking P1 makes the dummy replay that side.
