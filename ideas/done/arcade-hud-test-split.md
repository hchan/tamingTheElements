---
status: done
added: 2026-12-08
sim: no
size: S
---
# arcade-hud-test-split

Split src/game/hud/arcade-hud.test.ts (421 lines): move the describe blocks 'damage numbers', 'projectToHud', 'clearOfPops', 'clampNumber', 'clampNumber on a tall frame', 'hudFrame' and 'damage numbers during the TAG! call' to new src/game/hud/arcade-hud-numbers.test.ts, trimming imports. Acceptance: both files under 250 lines, same test count, lint clean.
