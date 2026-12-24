---
status: idea
priority: high
added: 2026-12-23
sim: yes
size: M
blocked-by: magic-bar-locks-1224, magic-spell-names-1224, magic-refusal-lines-1224, magic-help-guide-1224, magic-measure-golive-1224
---

# magic-m11-flip-1224

Goal: switch magic on with the next free SIM_VERSION; re-record Arcade goldens and baselines with that reason

Files: src/core/data/arcade-magic.ts, src/core/version.ts, docs/design/dark-flags.md, docs/DETERMINISM.md, golden and balance fixtures, src/game/app/arcade-setup.test.ts, src/game/scenes/arena-logic.test.ts

Test: the production setup has withMagic

Acceptance: gate:commit green; hand-scripted and Classic goldens change header only
