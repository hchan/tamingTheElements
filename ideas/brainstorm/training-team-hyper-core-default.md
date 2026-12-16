---
status: idea
priority: high
added: 2026-12-15
sim: no
size: S
---

# training-team-hyper-core-default

Goal: Default `teamHyperRules` to the exported core DELAYED_HYPER data (delayed-hyper-core-export is done). Move the mvc-training-mode-assists idea to done; its assist row is already wired and appears at go-live.

Files: src/game/app/training.ts, src/game/app/training-frame-data.ts, src/game/app/training-frame-data.test.ts, ideas/brainstorm/mvc-training-mode-assists.md

Test: unit: the default rules equal the core data

Acceptance: the row follows the core flag; the idea is in ideas/done
