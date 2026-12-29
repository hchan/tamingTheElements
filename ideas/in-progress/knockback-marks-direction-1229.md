---
status: in-progress
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Knocked-back marks trail behind the throw

The four speed lines of a knocked-back hero (`flung` in `src/game/fx/cc-fx-parts.ts`) are drawn on the hero's left whichever
way it is thrown, so a hero thrown left gets them in front. Make them trail behind the real movement, including a mostly
vertical throw. Drawing only: no `src/core` change.
