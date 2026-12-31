---
status: done
added: 2026-12-30
priority: medium
class: bug
---

# Two-player hero panel names keys that drive Player 2

Problem: with the fighting-game key layout, Versus "Two players" drops J and K from Player 1, yet the hero panel's "Learn this hero" lines still name them.

## Outcome

In a two-player pick the panel names Player 1's effective keys (Space and Enter under that layout). Test: `src/game/app/arcade-versus-panel-keys.dom.test.ts`.
